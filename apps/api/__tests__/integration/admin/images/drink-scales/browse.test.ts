import request from 'supertest';

import { suite } from '@intake24/api-tests/integration/helpers';

export default () => {
  const url = '/api/admin/images/drinkware-sets/drinkwareSetForScales/scales';
  const invalidUrl = '/api/admin/images/drinkware-sets/invalidDrinkwareSet/scales';
  const permissions = ['drinkware-sets:browse'];

  it('missing authentication / authorization', async () => {
    await suite.sharedTests.assert401and403('get', url, { permissions });
  });

  describe('authenticated / resource authorized', () => {
    beforeAll(async () => {
      await suite.util.setPermission(permissions);
    });

    it(`should return 404 when parent record doesn't exist`, async () => {
      await suite.sharedTests.assertMissingRecord('get', invalidUrl);
    });

    it('should return 200 and V1 and V2 scales', async () => {
      const { status, body } = await request(suite.app)
        .get(url)
        .set('Accept', 'application/json')
        .set('Authorization', suite.bearer.user);

      expect(status).toBe(200);
      expect(body).toBeArrayOfSize(2);
      expect(body).toIncludeAllPartialMembers([
        { choiceId: '1', version: 2 },
        { choiceId: '2', version: 1 },
      ]);
    });
  });
};
