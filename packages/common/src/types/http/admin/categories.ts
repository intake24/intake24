import type { Pagination } from '../generic';
import type { PortionSizeParameter } from '@intake24/common/surveys/portion-size';

import { z } from 'zod';

import { portionSizeMethod, portionSizeParameters } from '@intake24/common/surveys/portion-size';

import { inheritableAttributes } from './attributes';
import { categoryPortionSizeMethodAttributes, portionSizeMethodAttributes } from './portion-size-methods';

export const createCategoryRequest = z.object({
  code: z.string().min(1).max(64),
  englishName: z.string().min(1).max(256),
  name: z.string().min(1).max(256),
  hidden: z.boolean(),
  tags: z.string().array().optional(),
  version: z.uuid().optional(),
  attributes: inheritableAttributes,
  parentCategories: z.string().array().optional(),
  portionSizeMethods: portionSizeMethod.array(),
});
export type CreateCategoryRequest = z.infer<typeof createCategoryRequest>;

export const updateCategoryRequest = createCategoryRequest.omit({ code: true, version: true });
export type UpdateCategoryRequest = z.infer<typeof updateCategoryRequest>;

export const categoryAttributes = z.object({
  id: z.string(),
  code: z.string().min(1).max(64),
  localeId: z.string().min(1).max(64),
  englishName: z.string().min(1).max(256),
  name: z.string().min(1).max(256),
  simpleName: z.string().nullish(),
  hidden: z.boolean(),
  tags: z.string().array(),
  icon: z.string().min(1).max(64).nullable(),
  version: z.uuid(),
});
export type CategoryAttributes = z.infer<typeof categoryAttributes>;

export const categoryEntry = categoryAttributes.extend({
  get parentCategories() {
    return categoryAttributes.array().optional();
  },
  attributes: inheritableAttributes.optional(),
  portionSizeMethods: categoryPortionSizeMethodAttributes.array().optional(),
});
export type CategoryEntry = z.infer<typeof categoryEntry>;

export const categoryInput = categoryAttributes.omit({
  id: true,
  localeId: true,
  simpleName: true,
}).partial({
  tags: true,
  icon: true,
  version: true,
}).extend({
  attributes: inheritableAttributes.optional(),
  parentCategories: categoryAttributes.pick({ id: true }).array().optional(),
  portionSizeMethods: categoryPortionSizeMethodAttributes
    .partial({ id: true, categoryId: true })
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
export type CategoryInput = z.infer<typeof categoryInput>;

export const categoryCopyInput = categoryAttributes.pick({
  code: true,
  name: true,
  englishName: true,
});
export type CategoryCopyInput = z.infer<typeof categoryCopyInput>;

export const bulkCategoryInput = categoryAttributes.omit({
  id: true,
  localeId: true,
  simpleName: true,
}).partial({
  tags: true,
  icon: true,
  version: true,
}).extend({
  attributes: inheritableAttributes.optional(),
  parentCategories: categoryAttributes.shape.code.array().optional(),
  portionSizeMethods: portionSizeMethodAttributes.array().optional(),
});
export type BulkCategoryInput = z.infer<typeof bulkCategoryInput>;

export const categoryListEntry = categoryAttributes.pick({
  id: true,
  code: true,
  localeId: true,
  name: true,
  englishName: true,
  hidden: true,
});
export type CategoryListEntry = z.infer<typeof categoryListEntry>;

export type CategoriesResponse = Pagination<CategoryListEntry>;

export const simpleCategoryEntry = z.object({
  id: z.string(),
  code: z.string(),
  localeId: z.string(),
  version: z.string(),
  name: z.string(),
  portionSizeMethods: portionSizeMethod.array(),
});
export type SimpleCategoryEntry = z.infer<typeof simpleCategoryEntry>;
