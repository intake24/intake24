import { initContract } from '@ts-rest/core';
import { z } from 'zod';

import {
  createDrinkwareScaleV1Request,
  createDrinkwareScaleV2Request,
  drinkScaleStoreQuery,
  drinkwareScaleEntry,
  drinkwareScaleV2Entry,
} from '@intake24/common/types/http/admin';

const contract = initContract();

const drinkScaleEntry = z.union([drinkwareScaleEntry, drinkwareScaleV2Entry]);

export const drinkScale = contract.router({
  browse: {
    method: 'GET',
    path: '/admin/images/drinkware-sets/:drinkwareSetId/scales',
    responses: {
      200: drinkScaleEntry.array(),
    },
    summary: 'Browse drink scales',
    description: 'List all drink scales (V1 and V2) of drinkware set',
  },
  destroyAll: {
    method: 'DELETE',
    path: '/admin/images/drinkware-sets/:drinkwareSetId/scales',
    body: null,
    responses: {
      204: contract.noBody(),
    },
    summary: 'Delete drink scales',
    description: 'Delete all drink scales of drinkware set',
  },
  read: {
    method: 'GET',
    path: '/admin/images/drinkware-sets/:drinkwareSetId/scales/:choiceId',
    responses: {
      200: drinkScaleEntry,
    },
    summary: 'Get drink scale',
    description: 'Get drink scale by choice id, V2 scale takes precedence over V1',
  },
  destroy: {
    method: 'DELETE',
    path: '/admin/images/drinkware-sets/:drinkwareSetId/scales/:choiceId',
    body: null,
    responses: {
      204: contract.noBody(),
    },
    summary: 'Delete drink scale',
    description: 'Delete drink scale (V1 and V2) by choice id',
  },
  storeV1: {
    method: 'POST',
    contentType: 'multipart/form-data',
    path: '/admin/images/drinkware-sets/:drinkwareSetId/scales/:choiceId/v1',
    query: drinkScaleStoreQuery,
    body: createDrinkwareScaleV1Request,
    responses: {
      201: drinkwareScaleEntry,
    },
    summary: 'Create drink scale (V1)',
    description: 'Create legacy drink scale with base and overlay image',
  },
  storeV2: {
    method: 'POST',
    contentType: 'multipart/form-data',
    path: '/admin/images/drinkware-sets/:drinkwareSetId/scales/:choiceId/v2',
    query: drinkScaleStoreQuery,
    body: createDrinkwareScaleV2Request,
    responses: {
      201: drinkwareScaleV2Entry,
    },
    summary: 'Create drink scale (V2)',
    description: 'Create drink scale with base image and outline coordinates',
  },
});
