import request from 'supertest';

import { suite } from '@intake24/api-tests/integration/helpers';
import { UserSubscription } from '@intake24/db';

export default () => {
  const url = '/api/subscriptions';

  it('should return 401 when no / invalid token', async () => {
    await suite.sharedTests.assertMissingAuthentication('delete', url);
  });

  it('should return 400 for missing input data', async () => {
    await suite.sharedTests.assertInvalidInput('delete', url, ['endpoint']);
  });

  it('should remove only the given subscription of the current user', async () => {
    const userId = suite.data.system.respondent.userId;
    const [removed, kept] = ['removed', 'kept'].map(path => `https://fcm.googleapis.com/fcm/send/${path}`);
    const create = (userId: string, endpoint: string) => UserSubscription.create({
      userId,
      type: 'web-push',
      subscription: {
        endpoint,
        expirationTime: null,
        keys: { p256dh: 'p256dh', auth: 'auth' },
      },
    });
    const own = await create(userId, removed);
    const others = await Promise.all([
      create(userId, kept),
      create(suite.data.system.user.id, removed),
    ]);

    const { status, body } = await request(suite.app)
      .delete(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.respondent)
      .send({ endpoint: removed });

    expect(status).toBe(204);
    expect(body).toBeEmpty();
    const id = others.map(item => item.id);
    expect(await UserSubscription.findByPk(own.id)).toBeNull();
    expect(await UserSubscription.count({
      where: { id },
    })).toBe(2);

    await UserSubscription.destroy({
      where: { id },
    });
  });
};
