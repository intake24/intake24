import type { FoodState } from '../surveys';

import { directWeightComplete, portionSizeComplete } from './portion-size-checks';

function food(portionSize: object | null, flags: string[] = ['portion-size-method-complete']): FoodState {
  return { type: 'encoded-food', flags, portionSize } as unknown as FoodState;
}

describe('portion size checks', () => {
  it('should be complete when flagged and serving weight is set', () => {
    expect(portionSizeComplete(food({ method: 'direct-weight', servingWeight: 10 }))).toBe(true);
  });

  it('should not be complete without serving weight or completion flag', () => {
    expect(portionSizeComplete(food({ method: 'direct-weight', servingWeight: null }))).toBe(false);
    expect(portionSizeComplete(food({ method: 'direct-weight', servingWeight: 10 }, []))).toBe(false);
    expect(portionSizeComplete(food(null))).toBe(false);
  });

  it('should warn with the expected method when portion size data is for another method', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(directWeightComplete(food({ method: 'as-served', serving: null }))).toBe(false);
    expect(warn).toHaveBeenCalledWith('Selected portion size method is "direct-weight" but portion size data is for as-served');

    warn.mockRestore();
  });
});
