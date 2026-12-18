import type { UpdateFoodSubset } from '@intake24/common/prompts';
import type { ListOption } from '@intake24/common/types';

import { updateFoodSubsetKey, updateFoodSubsetsLimit } from '@intake24/common/prompts';

export function isValidUpdateFoodSubset(values: string[], options: ListOption[]) {
  if (!values.length || new Set(values).size !== values.length)
    return false;

  const selected = values.map(value => options.find(option => option.value === value));
  if (selected.includes(undefined))
    return false;

  return selected.length === 1 || selected.every(option => !option!.exclusive);
}

export function keepValidUpdateFoodSubsets<T extends Pick<UpdateFoodSubset, 'options'>>(subsets: T[], options: ListOption[]) {
  const keys = new Set<string>();

  return subsets.filter((subset) => {
    const key = updateFoodSubsetKey(subset.options);
    if (keys.has(key) || !isValidUpdateFoodSubset(subset.options, options))
      return false;

    keys.add(key);
    return true;
  });
}

export function countUpdateFoodSubsets(options: ListOption[]) {
  const exclusive = options.filter(option => option.exclusive).length;
  const inclusive = options.length - exclusive;

  return 2 ** inclusive - 1 + exclusive;
}

export function hasDuplicateOptionValues(options: ListOption[]) {
  return new Set(options.map(option => option.value)).size !== options.length;
}

export function generateUpdateFoodSubsets(options: ListOption[]): string[][] {
  if (hasDuplicateOptionValues(options))
    throw new Error('Cannot generate subsets for options with duplicate values');

  const count = countUpdateFoodSubsets(options);
  if (count > updateFoodSubsetsLimit)
    throw new Error(`Cannot generate ${count} subsets, limit is ${updateFoodSubsetsLimit}`);

  const inclusive = options.filter(option => !option.exclusive);
  const exclusive = options.filter(option => option.exclusive);
  const subsets: string[][] = [];

  for (let mask = 1; mask < 2 ** inclusive.length; mask++) {
    subsets.push(
      inclusive.filter((_, idx) => (mask & (1 << idx)) !== 0).map(option => option.value),
    );
  }

  subsets.sort((a, b) => a.length - b.length);

  return [
    ...subsets,
    ...exclusive.map(option => [option.value]),
  ];
}
