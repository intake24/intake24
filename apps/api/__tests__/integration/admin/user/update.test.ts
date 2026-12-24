import request from 'supertest';

import { suite } from '@intake24/api-tests/integration/helpers';
import { User } from '@intake24/db';

export default () => {
  const url = '/api/admin/user';

  it('missing authentication / authorization', async () => {
    await suite.sharedTests.assertMissingAuthentication('patch', url);
  });

  it('should return 400 for invalid input data', async () => {
    await suite.sharedTests.assertInvalidInput('patch', url, ['name', 'phone', 'emailNotifications'], {
      input: { name: false, phone: 123456, emailNotifications: 'string' },
    });
  });

  it('should return 200 and profile data', async () => {
    const { status, body } = await request(suite.app)
      .patch(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.user)
      .send({ name: 'Updated name', phone: '+447777111222' });

    expect(status).toBe(200);
    expect(body).toBeEmpty();
  });

  it('should save email notification preference and keep other fields', async () => {
    await request(suite.app)
      .patch(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.user)
      .send({ emailNotifications: false })
      .expect(200);

    const { body } = await request(suite.app)
      .get(url)
      .set('Accept', 'application/json')
      .set('Authorization', suite.bearer.user);

    expect(body.profile).toMatchObject({
      name: 'Updated name',
      phone: '+447777111222',
      emailNotifications: false,
    });
    const user = await User.findByPk(suite.data.system.user.id, { rejectOnEmpty: true });
    expect(user.simpleName).toBe('updated name');
  });
};
