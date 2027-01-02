import { netPortionWeight } from './portion-size';

describe('netPortionWeight', () => {
  it('should subtract leftovers from serving', () => {
    expect(netPortionWeight(80, 30)).toBe(50);
  });

  it('should not go below zero when leftovers exceed serving', () => {
    expect(netPortionWeight(50, 80)).toBe(0);
  });
});
