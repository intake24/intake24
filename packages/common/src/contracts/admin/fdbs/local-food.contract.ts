import { initContract } from '@ts-rest/core';
import { z } from 'zod';

import {
  createFoodRequest,
  createFoodRequestOptions,
  localFoodEntry,
} from '@intake24/common/types/http/admin';

const contract = initContract();

export const localFood = contract.router({
  readEnabledFoods: {
    method: 'GET',
    path: '/admin/foods/local/:localeId/enabled-foods',
    responses: {
      200: z.string().array(),
    },
    summary: 'Get enabled food codes',
    description: 'Get codes of all foods in locale (by locale code)',
  },
  store: {
    method: 'POST',
    path: '/admin/foods/local/:localeId',
    query: createFoodRequestOptions,
    body: createFoodRequest,
    responses: {
      200: localFoodEntry.optional(),
      201: localFoodEntry.optional(),
    },
    summary: 'Create local food',
    description: 'Create local food (200 when existing food updated). Body is returned only with return=true. Deprecated: used by api-client-v4.',
  },
  read: {
    method: 'GET',
    path: '/admin/foods/local/:localeId/:foodId',
    responses: {
      200: localFoodEntry,
    },
    summary: 'Get local food',
    description: 'Get local food by locale code and food code. Deprecated: used by api-client-v4.',
  },
});
