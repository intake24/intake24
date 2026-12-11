import type { ActionItem } from '@intake24/common/prompts';

import {
  isUpdateFoodActionConfigured,
  updateFoodCodePlaceholder,
  updateFoodSubsetKey,
} from '@intake24/common/prompts';

function updateFood(code: string): ActionItem {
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
});
