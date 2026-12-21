import ioc from '@intake24/api/ioc';
import { FoodsLocale, StandardUnit } from '@intake24/db';

export default () => {
  const localeId = 'su_bulk_test';

  const unit = (code: string, en: string) => ({
    code,
    name: code,
    icon: null,
    estimateIn: { en: `${en} estimate` },
    howMany: { en: `${en} how many` },
  });

  const unitsInLocale = async () => (await StandardUnit.findAll({
    where: { localeId },
    order: [
      ['code', 'ASC'],
    ],
  }))
    .map(({ code, estimateIn }) => ({ code, estimateIn }));

  beforeAll(async () => {
    await FoodsLocale.create({
      id: localeId,
      englishName: 'Standard units bulk test',
      localName: 'Standard units bulk test',
      respondentLanguageId: 'en',
      adminLanguageId: 'en',
      countryFlagCode: 'gb',
      textDirection: 'ltr',
      foodIndexEnabled: false,
      foodIndexLanguageBackendId: 'en',
    });
  });

  afterEach(async () => {
    await StandardUnit.destroy({
      where: { localeId },
    });
  });

  afterAll(async () => {
    await FoodsLocale.destroy({
      where: { id: localeId },
    });
  });

  it.each(['abort', 'skip', 'overwrite'] as const)('inserts units into an empty locale (%s)', async (onConflict) => {
    await ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('cans', 'cans'),
      unit('slices', 'slices'),
    ], onConflict);

    expect(await unitsInLocale()).toEqual([
      {
        code: 'cans',
        estimateIn: { en: 'cans estimate' },
      },
      {
        code: 'slices',
        estimateIn: { en: 'slices estimate' },
      },
    ]);
  });

  it('aborts when the locale already has units', async () => {
    await ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('cans', 'cans'),
    ], 'abort');

    await expect(ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('slices', 'slices'),
    ], 'abort'))
      .rejects
      .toThrow(`Standard units already exist for locale: ${localeId}`);
  });

  it('skips when the locale already has units', async () => {
    await ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('cans', 'cans'),
    ], 'abort');
    await ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('cans', 'new cans'),
      unit('slices', 'slices'),
    ], 'skip');

    expect(await unitsInLocale()).toEqual([
      {
        code: 'cans',
        estimateIn: { en: 'cans estimate' },
      },
    ]);
  });

  it('updates existing and inserts new units on overwrite', async () => {
    await ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('cans', 'cans'),
      unit('bars', 'bars'),
    ], 'abort');
    await ioc.cradle.adminLocaleService.bulkUpdateStandardUnits(localeId, [
      unit('cans', 'new cans'),
      unit('slices', 'slices'),
    ], 'overwrite');

    expect(await unitsInLocale()).toEqual([
      {
        code: 'bars',
        estimateIn: { en: 'bars estimate' },
      },
      {
        code: 'cans',
        estimateIn: { en: 'new cans estimate' },
      },
      {
        code: 'slices',
        estimateIn: { en: 'slices estimate' },
      },
    ]);
  });
};
