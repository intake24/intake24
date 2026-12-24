import type { Job as BullJob, JobProgress, JobsOptions } from 'bullmq';

import type { PushPayload } from '..';
import type { IoC } from '@intake24/api/ioc';
import type { JobData, JobParams, JobType } from '@intake24/common/types';

import { Queue, Worker } from 'bullmq';
import { Op } from 'sequelize';
import { v7 } from 'uuid';

import { requestContextStorage } from '@intake24/common-backend';
import { Job as DbJob } from '@intake24/db';

import { shouldEmailSupport, shouldNotify } from './job-notifications';
import { QueueHandler } from './queue-handler';

export type JobInput<T extends JobType> = {
  type: T;
  params: JobParams[T];
  userId?: string | null;
};

const deliveryRetry: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 60_000 },
};

const jobRetries: Partial<Record<JobType, JobsOptions>> = {
  JobStatusNotification: deliveryRetry,
  // Webhooks share workers with survey submissions, so an endpoint that hangs must not hold them for long
  SurveyEventNotification: { ...deliveryRetry, attempts: 3 },
  SurveyFeedbackNotification: deliveryRetry,
  SurveyHelpRequestNotification: deliveryRetry,
  UserEmailVerificationNotification: deliveryRetry,
  UserPasswordResetNotification: deliveryRetry,
};

function getErrorType(error: unknown): string | null {
  if (!error || typeof error !== 'object')
    return null;

  const constructorName = 'constructor' in error && typeof error.constructor === 'function'
    ? error.constructor.name
    : null;

  return constructorName && constructorName !== 'Object'
    ? constructorName
    : null;
}

export default class JobsQueueHandler extends QueueHandler<JobData> {
  readonly name = 'jobs';

  private readonly cache;
  private readonly pusher;
  private readonly resolveDynamic;

  /**
   * Creates an instance of JobsQueueHandler
   *
   * @param {string} name
   * @memberof JobsQueueHandler
   */
  constructor({ cache, queueConfig, logger, pusher, resolveDynamic }: Pick<IoC, 'cache' | 'queueConfig' | 'logger' | 'pusher' | 'resolveDynamic'>) {
    super(queueConfig, logger.child({ service: 'JobsQueueHandler' }));
    this.cache = cache;
    this.pusher = pusher;
    this.resolveDynamic = resolveDynamic;
  }

  /**
   * Initialize JobsQueueHandler
   *
   * @memberof JobsQueueHandler
   */
  public async init() {
    const options = this.getOptions();

    this.queue = new Queue(this.name, {
      ...options,
      defaultJobOptions: {
        delay: 500,
        removeOnComplete: { age: 3600 },
        removeOnFail: { age: 24 * 3600 },
      },
    });
    this.queue.on('error', (err) => {
      this.logEventError(err);
    });

    for (let i = 0; i < this.config.workers; i++) {
      const worker = new Worker(this.name, this.processor.bind(this), options);

      worker
        .on('progress', this.tracked(async (job: BullJob<JobData>, progress: JobProgress) => {
          this.logger.debug(`${this.name}: ${job.name} | ${job.id} progress has been updated.`);

          const dbId = job.id?.replace('db-', '');
          if (!dbId) {
            this.logger.error(`${this.name}: ${job.name} | Missing queue job ID.`);
            return;
          }

          if (typeof progress === 'number' && progress < 1) {
            try {
              await DbJob.update(
                { progress },
                {
                  where: {
                    id: dbId,
                    progress: { [Op.lt]: progress },
                  },
                },
              );
            }
            catch (err) {
              this.logEventError(err);
            }
          }
        }))
        .on('completed', this.tracked(async (job: BullJob<JobData>) => {
          this.logger.info(`${this.name}: ${job.name} | ${job.id} has completed.`);

          const dbId = job.id?.replace('db-', '');
          if (!dbId) {
            this.logger.error(`${this.name}: ${job.name} | Missing queue job ID.`);
            return;
          }

          try {
            const dbJob = await DbJob.findByPk(dbId);
            if (!dbJob) {
              this.logger.error(`${this.name}: ${job.name} | ${job.id} not found.`);
              return;
            }

            await dbJob.update({
              completedAt: new Date(),
              progress: 1,
              successful: true,
              returnValue: job.returnvalue as any,
            });
            await this.notify(dbJob);
          }
          catch (err) {
            this.logEventError(err);
          }
        }))
        .on('failed', this.tracked(async (job: BullJob<JobData> | undefined, err: Error) => {
          const { message, name, stack } = err;
          const jobInfo = job
            ? `${job.name} | ${job.id}`
            : `"Removed job"`;

          this.logger.error(`${this.name}: ${jobInfo} has failed with: ${err.message}`, {
            message,
            name,
            stack,
          });

          if (job && !job.finishedOn)
            return;

          const dbId = job?.id?.replace('db-', '');
          if (!job || !dbId) {
            this.logger.error(`${this.name}: ${job?.name} | Missing queue job ID.`);
            return;
          }

          try {
            const dbJob = await DbJob.findByPk(dbId);
            if (!dbJob) {
              this.logger.error(`${this.name}: ${job.name} | ${job.id} not found.`);
              return;
            }

            const errorType = getErrorType(err);

            await dbJob.update({
              completedAt: new Date(),
              progress: 1,
              successful: false,
              message: job.failedReason,
              errorDetails: 'details' in err
                ? (err as any).details
                : null,
              errorType,
              returnValue: job.returnvalue as any,
              stackTrace: job.stacktrace,
            });
            await this.notify(dbJob);
          }
          catch (err) {
            this.logEventError(err);
          }
        }))
        .on('error', (err) => {
          this.logEventError(err);
        });

      this.workers.push(worker);
    }

    this.initQueueEvents();

    this.logger.info(`Queue ${this.name} has been loaded.`);
  }

  /**
   * Queue job processor
   *
   * @param {BullJob<JobData>} job
   * @memberof JobsQueueHandler
   */
  async processor(job: BullJob<JobData>) {
    const { id, data: { type, userId = null } } = job;

    if (!id) {
      this.logger.error(`Queue ${this.name}: Job ID missing.`);
      return;
    }

    const dbId = id.replace('db-', '');
    const dbJob = await DbJob.findByPk(dbId);
    if (!dbJob) {
      this.logger.error(`Queue ${this.name}: Job entry not found (${dbId}).`);
      return;
    }

    // Reset completion/error state explicitly so retries do not show stale failure metadata
    await dbJob.update({
      progress: 0,
      startedAt: new Date(),
      completedAt: null,
      successful: null,
      errorDetails: null,
      errorType: null,
      stackTrace: null,
    });

    return await requestContextStorage.run({
      type: 'request',
      id: v7(),
      userId,
    }, async () => {
      this.logger.debug(`Job initialized with user ID: ${userId}.`);
      const newJob = this.resolveDynamic(type);
      return await newJob.run(job);
    });
  }

  /**
   * Push job into the queue
   *
   * @private
   * @param {DbJob} job
   * @param {JobsOptions} [options]
   * @memberof JobsQueueHandler
   */
  private async queueJob(job: DbJob, options: JobsOptions = {}) {
    const { id, type, params, userId } = job;

    const bullJob = await this.queue.add(type, { type, params, userId }, {
      ...jobRetries[type],
      ...options,
      jobId: `db-${id}`,
    });

    this.logger.debug(`Queue ${this.name}: Job ${id} | ${type} queued.`);

    return bullJob;
  }

  /**
   * Add job to queue
   *
   * @template T
   * @param {JobInput<T>} input
   * @param {JobsOptions} [options]
   * @returns {Promise<DbJob>}
   * @memberof JobsQueueHandler
   */
  public async addJob<T extends JobType>(
    input: JobInput<T>,
    options: JobsOptions = {},
  ): Promise<DbJob> {
    const job = await DbJob.create(input);
    await this.queueJob(job, options);

    return job;
  }

  /**
   * Email support about a failure
   *
   * @param {JobParams['JobStatusNotification']} params
   * @param {string} [limitKey] failures sharing a key send at most one email per hour
   * @memberof JobsQueueHandler
   */
  public async emailSupport(params: JobParams['JobStatusNotification'], limitKey?: string) {
    if (limitKey && !(await this.cache.add(`support-notified:${limitKey}`, true, '1h')))
      return;

    try {
      await this.addJob({ type: 'JobStatusNotification', params });
    }
    catch (err) {
      if (limitKey)
        await this.cache.forget(`support-notified:${limitKey}`);
      throw err;
    }
  }

  private getSupportLimitKey({ type, params }: DbJob) {
    switch (type) {
      // Each failed submission may be a lost recall, so none are held back
      case 'SurveySubmission':
        return undefined;
      case 'SurveyEventNotification':
        return `survey:${(params as JobParams['SurveyEventNotification']).surveyId}`;
      default:
        return `job:${type}`;
    }
  }

  private async notify(job: DbJob) {
    const { id, type, userId, successful } = job;

    if (!userId || !shouldNotify(type)) {
      if (!successful && shouldEmailSupport(type)) {
        await this.emailSupport({ jobId: id }, this.getSupportLimitKey(job));
      }
      return;
    }

    await Promise.all([
      this.pusher.webPush(userId, this.createPushPayload(job)),
      this.addJob({
        type: 'JobStatusNotification',
        params: { jobId: id },
      }),
    ]);
  }

  private createPushPayload({ id, successful, message }: DbJob): PushPayload {
    const body = [
      'Requested action has just finished. Click on the notification to show details in application.',
    ];
    if (!successful && message)
      body.push(`Details: ${message}`);

    return {
      title: `${successful
        ? '✔️ SUCCESS'
        : '❌ ERROR'}: Job has finished.`,
      body: body.join(' '),
      url: `user/jobs/${id}`,
    };
  }
}
