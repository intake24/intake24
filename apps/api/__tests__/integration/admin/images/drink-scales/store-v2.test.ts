import { createReadStream } from 'node:fs';

import request from 'supertest';

import { suite } from '@intake24/api-tests/integration/helpers';

export default () => {
  const url = '/api/admin/images/drinkware-sets/drinkwareSetForScales/scales/1/v2';
  const permissions = ['drinkware-sets:create'];

  const output = {
    version: 2,
    choiceId: '1',
    label: { en: 'drinkScaleV2_label' },
    outlineCoordinates: [0, 0, 1, 0, 1, 1],
    volumeSamples: [0, 0, 1, 250],
    volumeMethod: 'lookUpTable',
  };

  const store = (path: string) => request(suite.app)
    .post(path)
    .set('Accept', 'application/json')
    .set('Authorization', suite.bearer.user)
    .field('label[en]', output.label.en)
    .field('outlineCoordinates[0]', 0)
    .field('outlineCoordinates[1]', 0)
    .field('outlineCoordinates[2]', 1)
    .field('outlineCoordinates[3]', 0)
    .field('outlineCoordinates[4]', 1)
    .field('outlineCoordinates[5]', 1)
    .field('volumeSamples[0]', 0)
    .field('volumeSamples[1]', 0)
    .field('volumeSamples[2]', 1)
    .field('volumeSamples[3]', 250)
    .field('volumeMethod', output.volumeMethod)
    .attach('image', createReadStream(suite.files.images.jpg), 'drinkScaleV2.jpg');

  it('missing authentication / authorization', async () => {
    await suite.sharedTests.assert401and403('post', url, { permissions });
  });

  describe('authenticated / resource authorized', () => {
    beforeAll(async () => {
      await suite.util.setPermission(permissions);
    });

    it('should return 400 for missing input data', async () => {
      await suite.sharedTests.assertInvalidInput('post', url, [
        'label',
        'outlineCoordinates',
        'volumeSamples',
        'volumeMethod',
      ]);
    });

    it('should return 400 for invalid input data', async () => {
      const { status, body } = await request(suite.app)
        .post(url)
        .set('Accept', 'application/json')
        .set('Authorization', suite.bearer.user)
        .field('label[en]', output.label.en)
        .field('outlineCoordinates[0]', 0)
        .field('volumeSamples[0]', 'notANumber')
        .field('volumeSamples[1]', 0)
        .field('volumeMethod', 'invalidMethod');

      expect(status).toBe(400);
      expect(body).toContainAllKeys(['errors', 'message']);
      expect(Object.keys(body.errors)).toIncludeAllMembers(['outlineCoordinates', 'volumeMethod']);
      expect(Object.keys(body.errors).some(key => key.startsWith('volumeSamples'))).toBeTrue();
    });

    it('should return 400 for missing input file', async () => {
      const { status, body } = await request(suite.app)
        .post(url)
        .set('Accept', 'application/json')
        .set('Authorization', suite.bearer.user)
        .field('label[en]', output.label.en)
        .field('outlineCoordinates[0]', 0)
        .field('outlineCoordinates[1]', 0)
        .field('volumeSamples[0]', 0)
        .field('volumeSamples[1]', 0)
        .field('volumeMethod', output.volumeMethod);

      expect(status).toBe(400);
      expect(body).toContainAllKeys(['errors', 'message']);
      expect(body.errors).toContainAllKeys(['image']);
    });

    it(`should return 404 when parent record doesn't exist`, async () => {
      const { status } = await store('/api/admin/images/drinkware-sets/invalidDrinkwareSet/scales/1/v2');

      expect(status).toBe(404);
    });

    it('should return 201 and new resource', async () => {
      const { status, body } = await store(url);

      expect(status).toBe(201);
      expect(body).toMatchObject(output);
    });

    it('should return 409 for existing scale without updateOnConflict', async () => {
      const { status } = await store(url);

      expect(status).toBe(409);
    });

    it('should return 201 and replace existing scale with updateOnConflict', async () => {
      const { status, body } = await store(`${url}?updateOnConflict=true`);

      expect(status).toBe(201);
      expect(body).toMatchObject(output);
    });
  });
};
