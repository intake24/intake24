import request from 'supertest';

import { suite } from '@intake24/api-tests/integration/helpers';
import { UserSubscription } from '@intake24/db';

export default () => {
  const url = '/api/subscriptions';

  it('should return 401 when no / invalid token', async () => {
    await suite.sharedTests.assertMissingAuthentication('post', url);
  });

  it('should return 400 for missing input data', async () => {
    const { status, body } = await request(suite.app)
      .post(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.respondent)
      .send({});

    expect(status).toBe(400);
    expect(body).toContainAllKeys(['errors', 'message']);
    expect(body.errors).toContainAllKeys(['subscription']);
  });

  it('should return 400 for invalid input data', async () => {
    const { status, body } = await request(suite.app)
      .post(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.respondent)
      .send({
        subscription: {
          endpoint: 'invalid endpoint',
        },
      });

    expect(status).toBe(400);
    expect(body).toContainAllKeys(['errors', 'message']);
    expect(body.errors).toContainAllKeys([
      'subscription.endpoint',
      'subscription.expirationTime',
      'subscription.keys',
    ]);
  });

  it('should return 201 and no content', async () => {
    const { status, body } = await request(suite.app)
      .post(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.respondent)
      .send({
        subscription: {
          endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
          expirationTime: null,
          keys: {
            p256dh: 'p256dh',
            auth: 'auth',
          },
        },
      });

    expect(status).toBe(200);
    expect(body).toBeEmpty();
  });

  it('should keep one subscription per browser and hand it over to the current user', async () => {
    const send = (bearer: string, endpoint: string) => request(suite.app)
      .post(url)
      .set('Accept', 'application/json')
      .set('Authorization', bearer)
      .send({
        subscription: {
          endpoint,
          expirationTime: null,
          keys: { p256dh: 'p256dh', auth: 'auth' },
        },
      })
      .expect(200);

    const shared = 'https://fcm.googleapis.com/fcm/send/shared';
    const other = 'https://fcm.googleapis.com/fcm/send/other';
    await send(suite.bearer.respondent, shared);
    await send(suite.bearer.respondent, other);
    await send(suite.bearer.respondent, shared);
    await send(suite.bearer.user, shared);

    const find = (endpoint: string) => UserSubscription.findAll({
      where: { 'subscription.endpoint': endpoint },
    });
    expect((await find(shared)).map(({ userId }) => userId)).toEqual([suite.data.system.user.id]);
    expect(await find(other)).toHaveLength(1);

    const concurrent = 'https://fcm.googleapis.com/fcm/send/concurrent';
    await Promise.all(Array.from({ length: 8 }, () => send(suite.bearer.user, concurrent)));
    expect(await find(concurrent)).toHaveLength(1);

    await Promise.all([shared, other, concurrent].map(endpoint => UserSubscription.destroy({
      where: { 'subscription.endpoint': endpoint },
    })));
  });
};
