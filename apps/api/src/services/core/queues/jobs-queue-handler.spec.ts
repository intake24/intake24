import type { IoC } from '@intake24/api/ioc';

import JobsQueueHandler from './jobs-queue-handler';

const { worker, add, dbJobs } = vi.hoisted(() => ({
  worker: { listeners: [] as [event: string, listener: (...args: any[]) => unknown][] },
  add: vi.fn(),
  dbJobs: {
    findByPk: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('@intake24/db', () => ({ Job: dbJobs }));
vi.mock('bullmq', () => ({
  Queue: class {
    add = add;
    on() {}
  },
  Worker: class {
    close = async () => {};
    on(event: string, listener: (...args: any[]) => unknown) {
      worker.listeners.push([event, listener]);
      return this;
    }
  },
}));

async function emit(event: string, ...args: any[]) {
  await Promise.all(worker.listeners.filter(([name]) => name === event).map(([, listener]) => listener(...args)));
}

const logger = {
  child: () => logger,
  debug: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
};
const webPush = vi.fn();
const cached = new Set<string>();
const cache = {
  add: async (key: string) => !cached.has(key) && !!cached.add(key),
  forget: async (key: string) => cached.delete(key),
};
let handler: JobsQueueHandler;

function createDbJob(type: string, userId: string | null = '1', params: object = {}) {
  const job = {
    id: '42',
    type,
    userId,
    params,
    startedAt: new Date(),
    update: vi.fn(async (values: object) => Object.assign(job, values)),
  };
  dbJobs.findByPk.mockResolvedValue(job);
  return job;
}

describe('jobs queue handler notifications', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    cached.clear();
    worker.listeners = [];
    dbJobs.create.mockImplementation(async (input: object) => ({ id: '43', userId: null, ...input }));

    handler = new JobsQueueHandler({
      cache,
      queueConfig: { workers: 1, redis: {} },
      logger,
      pusher: { webPush },
    } as unknown as IoC);
    await handler.init();
  });

  it('should push and queue an email after a job completes', async () => {
    createDbJob('SurveyDataExport');
    await emit('completed', { id: 'db-42', name: 'SurveyDataExport', data: {} });

    expect(webPush).toHaveBeenCalledWith('1', expect.objectContaining({ url: 'user/jobs/42' }));
    expect(add).toHaveBeenCalledWith(
      'JobStatusNotification',
      expect.objectContaining({
        params: { jobId: '42' },
      }),
      expect.objectContaining({ attempts: 5 }),
    );
  });

  it('should wait for the last retry before notifying about a failure', async () => {
    createDbJob('SurveyDataExport');
    const job = {
      id: 'db-42',
      name: 'SurveyDataExport',
      data: {},
      failedReason: 'Broken',
    };

    await emit('failed', job, new Error('Broken'));
    expect(webPush).not.toHaveBeenCalled();

    await emit('failed', {
      ...job,
      finishedOn: Date.now(),
    }, new Error('Broken'));
    expect(webPush).toHaveBeenCalledOnce();
    expect(add).toHaveBeenCalledOnce();
  });

  it('should save the result but not notify when the job has no user', async () => {
    const dbJob = createDbJob('LocaleIndexBuild', null);
    await emit('completed', {
      id: 'db-42',
      name: 'LocaleIndexBuild',
      data: {},
    });

    expect(dbJob.update).toHaveBeenCalledWith(expect.objectContaining({ successful: true }));
    expect(webPush).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  const fail = (type: string) => emit('failed', {
    id: 'db-42',
    name: type,
    data: {},
    failedReason: 'Broken',
    finishedOn: Date.now(),
  }, new Error('Broken'));

  it.each([
    ['without a user', 'LocaleIndexBuild', null],
    ['that is silent for its user', 'SurveySubmission', '1'],
  ])('should email support about a failed job %s', async (_, type, userId) => {
    createDbJob(type, userId);
    await fail(type);

    expect(webPush).not.toHaveBeenCalled();
    expect(add).toHaveBeenCalledExactlyOnceWith(
      'JobStatusNotification',
      expect.objectContaining({
        params: { jobId: '42' },
      }),
      expect.objectContaining({ attempts: 5 }),
    );
  });

  it('should limit support emails per job type or survey webhook, except for lost submissions', async () => {
    createDbJob('LocaleIndexBuild', null);
    await fail('LocaleIndexBuild');
    await fail('LocaleIndexBuild');
    expect(add).toHaveBeenCalledTimes(1);

    createDbJob('SurveyEventNotification', '1', { surveyId: '7' });
    await fail('SurveyEventNotification');
    await fail('SurveyEventNotification');
    expect(add).toHaveBeenCalledTimes(2);

    createDbJob('SurveyEventNotification', '1', { surveyId: '8' });
    await fail('SurveyEventNotification');
    expect(add).toHaveBeenCalledTimes(3);

    createDbJob('SurveySubmission');
    await fail('SurveySubmission');
    await fail('SurveySubmission');
    expect(add).toHaveBeenCalledTimes(5);
  });

  it('should not hold back the next support email when queuing one fails', async () => {
    createDbJob('LocaleIndexBuild', null);
    dbJobs.create.mockRejectedValueOnce(new Error('Database is down'));
    await fail('LocaleIndexBuild');
    expect(add).not.toHaveBeenCalled();

    await fail('LocaleIndexBuild');
    expect(add).toHaveBeenCalledOnce();
  });

  it('should finish saving and notifying before workers are closed', async () => {
    const dbJob = createDbJob('SurveyDataExport');
    dbJob.update.mockImplementation(async (values) => {
      await new Promise(resolve => setTimeout(resolve, 20));
      return Object.assign(dbJob, values);
    });

    void emit('completed', { id: 'db-42', name: 'SurveyDataExport', data: {} });
    await handler.closeWorkers();

    expect(add).toHaveBeenCalledOnce();
  });

  it('should not email support about a completed silent job', async () => {
    createDbJob('SurveySubmission');
    await emit('completed', { id: 'db-42', name: 'SurveySubmission', data: {} });

    expect(add).not.toHaveBeenCalled();
  });

  it('should not email support when a status email or package verification fails', async () => {
    createDbJob('JobStatusNotification', null);
    await fail('JobStatusNotification');

    createDbJob('PackageVerification');
    await fail('PackageVerification');

    expect(add).not.toHaveBeenCalled();
  });
});
