import type { UpdateFoodAction } from '@intake24/common/prompts';

import {
  isUpdateFoodActionConfigured,
  updateFoodCodePlaceholder,
  updateFoodSubset,
  updateFoodSubsetKey,
} from '@intake24/common/prompts';

function updateFood(code: string): UpdateFoodAction {
  return {
    type: 'updateFood',
    params: { code },
  };
}

describe('update food action items', () => {
  describe('updateFoodSubsetKey', () => {
    it('should ignore value order', () => {
      expect(updateFoodSubsetKey(['b', 'a', 'c'])).toEqual(updateFoodSubsetKey(['c', 'b', 'a']));
    });

    it('should ignore duplicate values', () => {
      expect(updateFoodSubsetKey(['a', 'b', 'a'])).toEqual(updateFoodSubsetKey(['a', 'b']));
    });

    it('should distinguish different subsets', () => {
      expect(updateFoodSubsetKey(['a', 'b'])).not.toEqual(updateFoodSubsetKey(['a']));
    });
  });

  describe('isUpdateFoodActionConfigured', () => {
    it('should accept a food code', () => {
      expect(isUpdateFoodActionConfigured(updateFood('FOOD1'))).toBe(true);
    });

    it('should reject the placeholder code', () => {
      expect(isUpdateFoodActionConfigured(updateFood(updateFoodCodePlaceholder))).toBe(false);
    });

    it('should reject an empty code', () => {
      expect(isUpdateFoodActionConfigured(updateFood(''))).toBe(false);
    });
  });

  describe('updateFoodSubset', () => {
    it('should accept an update food subset', () => {
      expect(updateFoodSubset.safeParse({
        options: ['a'],
        action: updateFood('FOOD1'),
      }).success).toBe(true);
    });

    it('should reject other action types', () => {
      const subset = {
        options: ['a'],
        action: {
          type: 'deleteFood',
          params: { code: 'FOOD1' },
        },
      };
      expect(updateFoodSubset.safeParse(subset).success).toBe(false);
    });

    it('should reject null params', () => {
      const subset = {
        options: ['a'],
        action: { type: 'updateFood', params: null },
      };
      expect(updateFoodSubset.safeParse(subset).success).toBe(false);
    });

    it('should reject a non-string code', () => {
      const subset = {
        options: ['a'],
        action: {
          type: 'updateFood',
          params: { code: 1 },
        },
      };
      expect(updateFoodSubset.safeParse(subset).success).toBe(false);
    });

    it('should reject an empty option list', () => {
      expect(updateFoodSubset.safeParse({
        options: [],
        action: updateFood('FOOD1'),
      }).success).toBe(false);
    });
  });
});
