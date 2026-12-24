import { createReadStream } from 'node:fs';

import request from 'supertest';

import { suite } from '@intake24/api-tests/integration/helpers';

export default () => {
  const url = '/api/admin/images/drinkware-sets/drinkwareSetForScales/scales/2/v1';
  const permissions = ['drinkware-sets:create'];

  const output = {
    version: 1,
    choiceId: '2',
    label: { en: 'drinkScaleV1_label' },
    width: 100,
    height: 200,
    emptyLevel: 10,
    fullLevel: 190,
    volumeSamples: [0, 0, 1, 300],
  };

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
        'width',
        'height',
        'emptyLevel',
        'fullLevel',
        'volumeSamples',
      ]);
    });

    it('should return 400 for missing input files', async () => {
      const { status, body } = await request(suite.app)
        .post(url)
        .set('Accept', 'application/json')
        .set('Authorization', suite.bearer.user)
        .field('label[en]', output.label.en)
        .field('width', output.width)
        .field('height', output.height)
        .field('emptyLevel', output.emptyLevel)
        .field('fullLevel', output.fullLevel)
        .field('volumeSamples[0]', 0)
        .field('volumeSamples[1]', 0);

      expect(status).toBe(400);
      expect(body).toContainAllKeys(['errors', 'message']);
      expect(body.errors).toContainAllKeys(['baseImage']);
    });

    it('should return 201 and new resource', async () => {
      const { status, body } = await request(suite.app)
        .post(url)
        .set('Accept', 'application/json')
        .set('Authorization', suite.bearer.user)
        .field('label[en]', output.label.en)
        .field('width', output.width)
        .field('height', output.height)
        .field('emptyLevel', output.emptyLevel)
        .field('fullLevel', output.fullLevel)
        .field('volumeSamples[0]', 0)
        .field('volumeSamples[1]', 0)
        .field('volumeSamples[2]', 1)
        .field('volumeSamples[3]', 300)
        .attach('baseImage', createReadStream(suite.files.images.jpg), 'drinkScaleV1_base.jpg')
        .attach('overlayImage', createReadStream(suite.files.images.jpg), 'drinkScaleV1_overlay.jpg');

      expect(status).toBe(201);
      expect(body).toMatchObject(output);
    });
  });
};
