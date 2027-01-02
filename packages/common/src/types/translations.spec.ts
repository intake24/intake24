import { standardUnitRequest } from './http/admin/standard-units';
import { pkgV2AssociatedFood } from './package/foods';
import { pkgV2StandardUnit } from './package/standard-units';

describe('non-empty translations', () => {
  const unit = { code: 'cans', name: 'Cans', icon: null };

  it('accepts a single non-en translation', () => {
    expect(standardUnitRequest.safeParse({
      ...unit,
      estimateIn: { cy: 'caniau' },
      howMany: { cy: 'Sawl can?' },
    }).success).toBe(true);
  });

  it.each([
    {},
    { en: '' },
    { en: '  ', cy: null },
  ])('rejects %j in the admin request and the package', (translation) => {
    expect(standardUnitRequest.safeParse({
      ...unit,
      estimateIn: translation,
      howMany: { en: 'How many cans?' },
    }).success).toBe(false);
    expect(pkgV2StandardUnit.safeParse({
      ...unit,
      estimateIn: translation,
      howMany: { en: 'How many cans?' },
    }).success).toBe(false);
    expect(pkgV2AssociatedFood.safeParse({
      orderBy: '1',
      foodCode: 'F2',
      linkAsMain: false,
      genericName: translation,
      promptText: { en: 'Did you have milk?' },
    }).success).toBe(false);
  });
});
