import type { FoodBuilderState, FoodState, PortionSizeMethodId, PortionSizeStates } from '../surveys';

export function portionSizeMethodSelected(food: FoodState, method: PortionSizeMethodId): boolean {
  if (food.type !== 'encoded-food')
    return false;

  if (food.portionSizeMethodIndex === null)
    return false;

  if (food.data.portionSizeMethods.at(food.portionSizeMethodIndex)?.method !== method)
    return false;

  if (food.portionSize !== null) {
    if (food.portionSize.method !== method) {
      console.warn(
        `Selected portion size method is ${method} but portion size data is for ${food.portionSize.method}`,
      );
      return false;
    }
  }

  return true;
}

function completedPortionSize<M extends keyof PortionSizeStates>(
  food: FoodState,
  method: M,
): PortionSizeStates[M] | undefined {
  if (
    food.type !== 'encoded-food'
    || !food.portionSize
    || !food.flags.includes('portion-size-method-complete')
  ) {
    return undefined;
  }

  if (food.portionSize.method !== method) {
    console.warn(
      `Selected portion size method is "${method}" but portion size data is for ${food.portionSize.method}`,
    );
    return undefined;
  }

  return food.portionSize as PortionSizeStates[M];
}

function servingWeightComplete(food: FoodState, method: keyof PortionSizeStates): boolean {
  const portionSize = completedPortionSize(food, method);
  return !!portionSize && 'servingWeight' in portionSize && portionSize.servingWeight !== null;
}

export function asServedComplete(food: FoodState): boolean {
  const portionSize = completedPortionSize(food, 'as-served');
  return !!portionSize && portionSize.serving !== null;
}

export const autoComplete = (food: FoodState) => servingWeightComplete(food, 'auto');
export const cerealComplete = (food: FoodState) => servingWeightComplete(food, 'cereal');
export const directWeightComplete = (food: FoodState) => servingWeightComplete(food, 'direct-weight');
export const guideImageComplete = (food: FoodState) => servingWeightComplete(food, 'guide-image');
export const pizzaComplete = (food: FoodState) => servingWeightComplete(food, 'pizza');
export const pizzaV2Complete = (food: FoodState) => servingWeightComplete(food, 'pizza-v2');
export const standardPortionComplete = (food: FoodState) => servingWeightComplete(food, 'standard-portion');
export const unknownComplete = (food: FoodState) => servingWeightComplete(food, 'unknown');

export function drinkScaleComplete(food: FoodState): boolean {
  const portionSize = completedPortionSize(food, 'drink-scale');
  return (
    !!portionSize
    && portionSize.imageUrl !== null
    && portionSize.servingWeight !== null
    && portionSize.drinkwareId !== null
  );
}

export function milkInAHotDrinkComplete(food: FoodState): boolean {
  const portionSize = completedPortionSize(food, 'milk-in-a-hot-drink');
  return !!portionSize && portionSize.milkPartIndex !== null && portionSize.milkVolumePercentage !== null;
}

export function milkOnCerealComplete(food: FoodState): boolean {
  const portionSize = completedPortionSize(food, 'milk-on-cereal');
  return !!portionSize && portionSize.bowlIndex !== undefined && portionSize.milkLevelIndex !== undefined;
}

export function parentFoodPortionComplete(food: FoodState): boolean {
  const portionSize = completedPortionSize(food, 'parent-food-portion');
  return !!portionSize && portionSize.portionIndex !== null && portionSize.portionValue !== null;
}

export function recipeComplete(food: FoodState): boolean {
  return food.type === 'recipe-builder';
}

export const portionSizeCompleteChecks = {
  'as-served': asServedComplete,
  auto: autoComplete,
  cereal: cerealComplete,
  'direct-weight': directWeightComplete,
  'drink-scale': drinkScaleComplete,
  'guide-image': guideImageComplete,
  'milk-in-a-hot-drink': milkInAHotDrinkComplete,
  'milk-on-cereal': milkOnCerealComplete,
  'parent-food-portion': parentFoodPortionComplete,
  pizza: pizzaComplete,
  'pizza-v2': pizzaV2Complete,
  'recipe-builder': recipeComplete,
  'standard-portion': standardPortionComplete,
  unknown: unknownComplete,
};

export function portionSizeComplete(food: FoodState): boolean {
  if (food.type !== 'encoded-food' || !food.portionSize)
    return false;

  return portionSizeCompleteChecks[food.portionSize.method](food);
}

export function foodBuilderComplete(food: FoodBuilderState): boolean {
  return !!food.flags.includes('food-builder-complete');
}
