import { z } from 'zod';

export const genericActionTypes = ['addMeal', 'next', 'review'] as const;
export const mealActionTypes = [
  'addFood',
  'deleteMeal',
  'editMeal',
  'mealTime',
  'selectMeal',
] as const;
export const foodActionTypes = [
  'deleteFood',
  'editFood',
  'selectFood',
  'changeFood',
  'updateFood',
] as const;
export const actionTypes = [
  ...genericActionTypes,
  ...mealActionTypes,
  ...foodActionTypes,
] as const;

export type GenericActionType = (typeof genericActionTypes)[number];
export type MealActionType = (typeof mealActionTypes)[number];
export type FoodActionType = (typeof foodActionTypes)[number];
export type ActionType = (typeof actionTypes)[number];

export const actionItem = z.object({
  type: z.enum(actionTypes),
  params: z.any(),
});

export type ActionItem = z.infer<typeof actionItem>;

export const updateFoodCodePlaceholder = 'FOOD_CODE';

export const updateFoodAction = z.object({
  type: z.literal('updateFood'),
  params: z.object({
    code: z.string(),
  }),
});

export type UpdateFoodAction = z.infer<typeof updateFoodAction>;

export function isUpdateFoodActionConfigured(action: UpdateFoodAction) {
  const { code } = action.params;
  return code !== '' && code !== updateFoodCodePlaceholder;
}

export const updateFoodSubsetsLimit = 32;

export const updateFoodSubset = z.object({
  options: z.array(z.string()).min(1),
  action: updateFoodAction,
});

export type UpdateFoodSubset = z.infer<typeof updateFoodSubset>;

export const localeUpdateFoodSubsets = z.record(
  z.string(),
  updateFoodSubset.array().max(updateFoodSubsetsLimit),
);

export type LocaleUpdateFoodSubsets = z.infer<typeof localeUpdateFoodSubsets>;

export function updateFoodSubsetKey(values: string[]) {
  const unique = [
    ...new Set(values),
  ];
  return JSON.stringify(unique.sort());
}
