import { pkgV2SynonymSet } from './synonym-sets';

describe('pkgV2SynonymSet', () => {
  it('accepts single words', () => {
    expect(pkgV2SynonymSet.safeParse(['yaourt', 'yogourt']).success).toBe(true);
  });

  it.each([
    [
      ['pomme de terre'],
    ],
    [
      [' '],
    ],
    [
      [''],
    ],
    [[]],
  ])('rejects %j', (synonymSet) => {
    expect(pkgV2SynonymSet.safeParse(synonymSet).success).toBe(false);
  });
});
