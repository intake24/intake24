import type { Pagination } from '../generic';
import type { PortionSizeParameter } from '@intake24/common/surveys/portion-size';

import { z } from 'zod';

import { portionSizeMethod, portionSizeParameters } from '@intake24/common/surveys/portion-size';

import { localeTranslations } from '../../common';
import { associatedFood, associatedFoodAttributes, associatedFoodRequest } from './associated-food';
import { inheritableAttributes } from './attributes';
import { categoryAttributes } from './categories';
import { nutrientTableRecordAttributes } from './nutrient-tables';
import { foodPortionSizeMethodAttributes, portionSizeMethodAttributes } from './portion-size-methods';

export const createFoodRequest = z.object({
  code: z.string().min(1).max(64),
  englishName: z.string().min(1).max(256),
  name: z.string().min(1).max(256),
  altNames: localeTranslations.optional(),
  tags: z.string().array().optional(),
  attributes: inheritableAttributes,
  parentCategories: z.string().array().optional(),
  nutrientTableCodes: z.record(z.string(), z.string()),
  portionSizeMethods: portionSizeMethod.array(),
  associatedFoods: associatedFood.array(),
});
export type CreateFoodRequest = z.infer<typeof createFoodRequest>;

export const createFoodRequestOptions = z.object({
  update: z.stringbool().default(false),
  return: z.stringbool().default(false),
});
export type CreateFoodRequestOptions = z.output<typeof createFoodRequestOptions>;

export const localFoodEntry = z.object({
  foodCode: z.string(),
  localeId: z.string(),
  id: z.string(),
  version: z.string(),
  name: z.string().nullable(),
  portionSizeMethods: portionSizeMethod.array(),
});
export type LocalFoodEntry = z.infer<typeof localFoodEntry>;

export const foodAttributes = z.object({
  id: z.string(),
  code: z.string().min(1).max(64),
  localeId: z.string().min(1).max(64),
  englishName: z.string().min(1).max(256),
  name: z.string().min(1).max(256).nullable(),
  simpleName: z.string().nullable(),
  altNames: localeTranslations,
  tags: z.string().array(),
  icon: z.string().min(1).max(64).nullable(),
  version: z.uuid(),
});
export type FoodAttributes = z.infer<typeof foodAttributes>;

export const foodEntry = foodAttributes.extend({
  associatedFoods: associatedFoodAttributes.array().optional(),
  attributes: inheritableAttributes.optional(),
  parentCategories: categoryAttributes.array().optional(),
  portionSizeMethods: foodPortionSizeMethodAttributes.array().optional(),
  nutrientRecords: nutrientTableRecordAttributes.array().optional(),
});
export type FoodEntry = z.infer<typeof foodEntry>;

export const foodInput = foodAttributes.omit({
  id: true,
  localeId: true,
  simpleName: true,
}).partial({
  altNames: true,
  tags: true,
  icon: true,
  version: true,
}).extend({
  attributes: inheritableAttributes.optional(),
  associatedFoods: associatedFoodRequest.partial({ id: true, foodId: true }).array().optional(),
  nutrientRecords: nutrientTableRecordAttributes.pick({ id: true }).array().optional(),
  parentCategories: categoryAttributes.pick({ id: true }).array().optional(),
  portionSizeMethods: foodPortionSizeMethodAttributes
    .partial({ id: true, foodId: true })
    .omit({ parameters: true })
    .extend({
      parameters: z.custom<PortionSizeParameter>(() => {
        return true;
      }),
    })
    .superRefine(
      ({ method, parameters }, ctx) => {
        const { success, error } = portionSizeParameters.shape[method].safeParse(parameters);
        if (!success) {
          error.issues.forEach((issue) => {
            issue.path.unshift('parameters');
            ctx.addIssue({ ...issue });
          });
        }
      },
    )
    .array()
    .optional(),
});
export type FoodInput = z.infer<typeof foodInput>;

export const bulkFoodInput = foodAttributes.omit({
  id: true,
  localeId: true,
  simpleName: true,
}).partial({
  altNames: true,
  tags: true,
  icon: true,
  version: true,
}).extend({
  attributes: inheritableAttributes,
  associatedFoods: associatedFoodRequest.omit({ id: true, foodId: true }).array(),
  nutrientRecords: nutrientTableRecordAttributes.pick({ nutrientTableId: true, nutrientTableRecordId: true }).array(),
  parentCategories: categoryAttributes.shape.code.array(),
  portionSizeMethods: portionSizeMethodAttributes.array(),
});
export type BulkFoodInput = z.infer<typeof bulkFoodInput>;

export const foodCopyInput = foodAttributes.pick({
  localeId: true,
  code: true,
  englishName: true,
  name: true,
});
export type FoodCopyInput = z.infer<typeof foodCopyInput>;

export const foodListEntry = foodAttributes.pick({
  id: true,
  code: true,
  localeId: true,
  name: true,
  englishName: true,
});
export type FoodListEntry = z.infer<typeof foodListEntry>;

export type FoodsResponse = Pagination<FoodListEntry>;
