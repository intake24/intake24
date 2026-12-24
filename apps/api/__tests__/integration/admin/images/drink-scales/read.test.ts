import { suite } from '@intake24/api-tests/integration/helpers';

export default () => {
  const baseUrl = '/api/admin/images/drinkware-sets/drinkwareSetForScales/scales';
  const permissions = ['drinkware-sets:read'];

  it('missing authentication / authorization', async () => {
    await suite.sharedTests.assert401and403('get', `${baseUrl}/1`, { permissions });
  });

  describe('authenticated / resource authorized', () => {
    beforeAll(async () => {
      await suite.util.setPermission(permissions);
    });

    it(`should return 404 when parent record doesn't exist`, async () => {
      await suite.sharedTests.assertMissingRecord('get', '/api/admin/images/drinkware-sets/invalidDrinkwareSet/scales/1');
    });

    it(`should return 404 when record doesn't exist`, async () => {
      await suite.sharedTests.assertMissingRecord('get', `${baseUrl}/999`);
    });

    it('should return 200 and V2 scale', async () => {
      await suite.sharedTests.assertRecord('get', `${baseUrl}/1`, { choiceId: '1', version: 2 });
    });

    it('should return 200 and V1 scale', async () => {
      await suite.sharedTests.assertRecord('get', `${baseUrl}/2`, { choiceId: '2', version: 1 });
    });
  });
};
