import type { Condition } from '@intake24/common/prompts';
import type { MealState } from '@intake24/common/surveys';

import { describe, expect, it } from 'vitest';

import { evaluateCondition } from './prompt-manager';

function food(kcal: number, linkedFoods: any[] = []) {
  return {
    type: 'encoded-food',
    flags: [],
    data: { kcalPer100g: kcal, categories: [], tags: [] },
    portionSize: { servingWeight: 100, leftoversWeight: 0 },
    linkedFoods,
  };
}

const meal = {
  foods: [
    food(100),
    food(100),
    food(200, [
      food(50),
    ]),
  ],
} as unknown as MealState;

function mealCondition(property: any): Condition {
  return { object: 'meal', orPrevious: false, property } as Condition;
}

describe('evaluateCondition with linked foods', () => {
  it('should sum meal energy once per food', () => {
    const condition = mealCondition({
      id: 'energy',
      type: 'value',
      check: { op: 'eq', value: 450 },
    });

    expect(evaluateCondition(condition, { meal })).toBe(true);
  });

  it('should count linked foods as foods', () => {
    const condition = mealCondition({
      id: 'numberOfFoods',
      type: 'entityValue',
      check: {
        op: 'eq',
        value: 4,
        entity: 'food',
        type: null,
      },
    });

    expect(evaluateCondition(condition, { meal })).toBe(true);
  });
});
