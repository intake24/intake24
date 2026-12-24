import type { Job } from 'bullmq';

import type { IoC } from '@intake24/api/ioc';

import { formatDuration, intervalToDuration } from 'date-fns';
import { lowerCase, upperFirst } from 'lodash-es';
import nunjucks from 'nunjucks';

import { shouldNotify } from '@intake24/api/services/core/queues/job-notifications';
import { getFrontEndUrl } from '@intake24/api/util';
import { Job as DbJob, Survey } from '@intake24/db';

import BaseJob from '../job';

type Report = {
  to: string[];
  audience: 'user' | 'survey-support' | 'system-support';
  type: string;
  successful: boolean;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  jobId?: string;
  taskName?: string;
  surveyName?: string;
  action: { url: string; text: string };
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export default class JobStatusNotification extends BaseJob<'JobStatusNotification'> {
  readonly name = 'JobStatusNotification';

  private readonly adminUserService;

  private readonly appConfig;

  private readonly mailer;

  constructor({ adminUserService, appConfig, logger, mailer }: Pick<IoC, 'adminUserService' | 'appConfig' | 'logger' | 'mailer'>) {
    super({ logger });

    this.adminUserService = adminUserService;
    this.appConfig = appConfig;
    this.mailer = mailer;
  }

  public async run(job: Job): Promise<void> {
    this.init(job);

    this.logger.debug('Job started.');

    const report = 'task' in this.params
      ? await this.getTaskReport(this.params.task)
      : await this.getJobReport(this.params.jobId);
    if (report?.to.length)
      await this.sendEmail(report);
    else
      this.logger.debug('No recipient to email.');

    this.logger.debug('Job finished.');
  }

  private get adminUrl() {
    const { base, admin } = this.appConfig.urls;
    return getFrontEndUrl(base, admin);
  }

  private async getTaskReport(task: Extract<typeof this.params, { task: unknown }>['task']): Promise<Report> {
    return {
      to: await this.adminUserService.getSystemSupportEmails(),
      audience: 'system-support',
      type: task.type,
      successful: false,
      error: task.error,
      startedAt: task.startedAt
        ? new Date(task.startedAt)
        : null,
      completedAt: new Date(task.completedAt),
      taskName: task.name,
      action: { url: `${this.adminUrl}/tasks/${task.id}`, text: 'View task' },
    };
  }

  private async getJobReport(jobId: string): Promise<Report | null> {
    const job = await DbJob.findByPk(jobId, {
      attributes: [
        'id',
        'type',
        'userId',
        'params',
        'successful',
        'message',
        'startedAt',
        'completedAt',
      ],
      include: [
        {
          association: 'user',
          attributes: [
            'id',
            'email',
            'emailNotifications',
            'disabledAt',
          ],
        },
      ],
    });
    if (!job) {
      this.logger.warn(`Job ${jobId} not found in database.`);
      return null;
    }

    const { type, userId, user, params, message, startedAt, completedAt } = job;
    const report = {
      type,
      successful: !!job.successful,
      error: job.successful ? null : message,
      startedAt,
      completedAt,
      jobId,
    };

    if (!userId || !shouldNotify(type)) {
      const survey = 'surveyId' in params
        ? await Survey.findByPk(params.surveyId, {
            attributes: ['id', 'name', 'supportEmail'],
          })
        : null;

      // Survey staff own the webhook, but may not have access to system jobs
      if (survey && type === 'SurveyEventNotification') {
        return {
          ...report,
          to: await this.adminUserService.getSurveySupportEmails(survey, 'failure-report'),
          audience: 'survey-support',
          surveyName: survey.name,
          action: { url: `${this.adminUrl}/surveys/${survey.id}`, text: 'View survey' },
        };
      }

      return {
        ...report,
        to: await this.adminUserService.getSystemSupportEmails(),
        audience: 'system-support',
        surveyName: survey?.name,
        action: { url: `${this.adminUrl}/jobs/${jobId}`, text: 'View job' },
      };
    }

    return {
      ...report,
      to: user?.email && user.emailNotifications && !user.disabledAt
        ? [user.email]
        : [],
      audience: 'user',
      action: { url: `${this.adminUrl}/user/jobs/${jobId}`, text: 'View job' },
    };
  }

  private async sendEmail({ to, type, successful, startedAt, completedAt, ...report }: Report) {
    const label = upperFirst(lowerCase(type));
    const name = report.taskName
      ? `${report.taskName} (${label})`
      : label;
    const subject = `${this.appConfig.fullName}: ${name} ${successful ? 'completed' : 'failed'}`;

    const html = nunjucks.render('mail/user/job-status.njk', {
      ...report,
      profileUrl: `${this.adminUrl}/user`,
      title: subject,
      status: successful ? 'success' : 'error',
      label,
      startedAt: startedAt && `${dateFormat.format(startedAt)} UTC`,
      duration: startedAt && completedAt && (
        formatDuration(intervalToDuration({ start: startedAt, end: completedAt })) || 'Less than a second'
      ),
    });

    await this.mailer.sendMail({ to, subject, html });
  }
}
