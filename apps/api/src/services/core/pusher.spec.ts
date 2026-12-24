import type { IoC } from '@intake24/api/ioc';

import { WebPushError } from 'web-push';

import Pusher from './pusher';

const { findAll, sendNotification } = vi.hoisted(() => ({
  findAll: vi.fn(),
  sendNotification: vi.fn(),
}));

vi.mock('@intake24/db', () => ({
  UserSubscription: { findAll },
}));
vi.mock('web-push', async importOriginal => ({
  ...await importOriginal<object>(),
  sendNotification,
}));

const logger = {
  child: () => logger,
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};
const payload = { title: 'Title', body: 'Body' };

function createSubscription(endpoint = 'https://fcm.googleapis.com/fcm/send/abc') {
  return {
    id: '1',
    subscription: { endpoint },
    destroy: vi.fn(),
  };
}

const fail = (statusCode: number) => new WebPushError('Received unexpected response code', statusCode, {}, 'reason', 'endpoint');

describe('pusher', () => {
  const pusher = new Pusher({ servicesConfig: {}, logger } as unknown as IoC);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([403, 404, 410])('should remove a subscription rejected with %i and continue with the next one', async (statusCode) => {
    const [stale, valid] = [
      createSubscription(),
      createSubscription(),
    ];
    findAll.mockResolvedValue([stale, valid]);
    sendNotification.mockRejectedValueOnce(fail(statusCode)).mockResolvedValueOnce({ statusCode: 201 });

    expect(await pusher.webPush('1', payload)).toHaveLength(1);
    expect(stale.destroy).toHaveBeenCalledOnce();
    expect(valid.destroy).not.toHaveBeenCalled();
  });

  it('should keep the subscription and log the reason on other failures', async () => {
    const subscription = createSubscription();
    findAll.mockResolvedValue([subscription]);
    sendNotification.mockRejectedValue(fail(500));

    await pusher.webPush('1', payload);

    expect(subscription.destroy).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('500'), { body: 'reason' });
  });

  it('should remove a stored subscription of an unknown push service without calling it', async () => {
    const subscription = createSubscription('https://localhost/abc');
    findAll.mockResolvedValue([subscription]);

    await pusher.webPush('1', payload);

    expect(sendNotification).not.toHaveBeenCalled();
    expect(subscription.destroy).toHaveBeenCalledOnce();
  });
});
