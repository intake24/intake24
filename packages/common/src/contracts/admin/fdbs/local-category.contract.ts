import { initContract } from '@ts-rest/core';
import { z } from 'zod';

import {
  createCategoryRequest,
  simpleCategoryEntry,
  updateCategoryRequest,
} from '@intake24/common/types/http/admin';

const contract = initContract();

export const localCategory = contract.router({
  store: {
    method: 'POST',
    path: '/admin/categories/local/:localeId',
    body: createCategoryRequest,
    responses: {
      201: contract.noBody(),
      409: simpleCategoryEntry,
    },
    summary: 'Create local category',
    description: 'Create local category, existing category is returned on conflict. Deprecated: used by api-client-v4.',
  },
  read: {
    method: 'GET',
    path: '/admin/categories/local/:localeId/:categoryId',
    responses: {
      200: simpleCategoryEntry,
    },
    summary: 'Get local category',
    description: 'Get local category by locale code and category code. Deprecated: used by api-client-v4.',
  },
  update: {
    method: 'PUT',
    path: '/admin/categories/local/:localeId/:categoryId',
    query: z.object({
      version: z.uuid(),
    }),
    body: updateCategoryRequest,
    responses: {
      204: contract.noBody(),
    },
    summary: 'Update local category',
    description: 'Update local category, version must match the current version. Deprecated: used by api-client-v4.',
  },
});
