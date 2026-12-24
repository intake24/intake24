import { suite } from '@intake24/api-tests/integration/helpers';

export default () => {
  const url = '/api/admin/images/drinkware-sets/drinkwareSetForScales/scales/2';
  const permissions = ['drinkware-sets:delete'];

  it('missing authentication / authorization', async () => {
    await suite.sharedTests.assert401and403('delete', url, { permissions });
  });

  describe('authenticated / resource authorized', () => {
    beforeAll(async () => {
      await suite.util.setPermission(permissions);
    });

    it(`should return 404 when record doesn't exist`, async () => {
      await suite.sharedTests.assertMissingRecord('delete', '/api/admin/images/drinkware-sets/drinkwareSetForScales/scales/999');
    });

    it('should return 204 and no content', async () => {
      await suite.sharedTests.assertRecordDeleted('delete', url);
    });

    it('should return 404 for already deleted record', async () => {
      await suite.sharedTests.assertMissingRecord('delete', url);
    });
  });
};
