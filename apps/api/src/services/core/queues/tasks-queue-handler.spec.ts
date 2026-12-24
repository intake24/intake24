import type { IoC } from '@intake24/api/ioc';

import TasksQueueHandler from './tasks-queue-handler';

const { worker } = vi.hoisted(() => ({
  worker: { listeners: [] as [event: string, listener: (...args: any[]) => unknown][] },
}));

vi.mock('@intake24/db', () => ({
  Task: {
    findAll: async () => [],
  },
}));
vi.mock('bullmq', () => ({
  Queue: class {
    on() {}
    getJobSchedulers = async () => [];
  },
  Worker: class {
    on(event: string, listener: (...args: any[]) => unknown) {
      worker.listeners.push([event, listener]);
      return this;
    }
  },
}));

const logger = {
  child: () => logger,
  debug: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
};

describe('tasks queue handler', () => {
  it('should report a failing task to support with a limit per task', async () => {
    const emailSupport = vi.fn();
    const handler = new TasksQueueHandler({
      jobsQueueHandler: { emailSupport },
      logger,
      queueConfig: { workers: 1, redis: {} },
    } as unknown as IoC);
    await handler.init();

    const job = {
      id: 'repeat:db-3:1',
      name: 'Nightly cleanup',
      repeatJobKey: 'db-3',
      processedOn: Date.parse('2026-12-23T02:00:00.000Z'),
      finishedOn: Date.parse('2026-12-23T02:00:05.000Z'),
      data: { type: 'PurgeExpiredTokens', params: {} },
    };
    await Promise.all(
      worker.listeners
        .filter(([event]) => event === 'failed')
        .map(([, listener]) => listener(job, new Error('Broken'))),
    );

    expect(emailSupport).toHaveBeenCalledExactlyOnceWith({
      task: {
        id: '3',
        name: 'Nightly cleanup',
        type: 'PurgeExpiredTokens',
        error: 'Broken',
        startedAt: '2026-12-23T02:00:00.000Z',
        completedAt: '2026-12-23T02:00:05.000Z',
      },
    }, 'task:3');
  });
});
