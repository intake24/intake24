import { suite } from '@intake24/api-tests/integration/helpers';
import ioc from '@intake24/api/ioc';
import { FoodBuilder, SynonymSet } from '@intake24/db';

export default () => {
  afterAll(async () => {
    const { id } = suite.data.system.Locale;

    await ioc.cradle.adminLocaleService.setFoodBuilders(id, []);
    await ioc.cradle.adminLocaleService.setSynonymSets(id, []);
  });

  it('should keep food builders linked to synonym sets on overwrite', async () => {
    const { id, code: localeId } = suite.data.system.Locale;
    const { adminLocaleService } = ioc.cradle;

    const sets = await adminLocaleService.setSynonymSets(id, [
      { localeId, synonyms: 'kept one' },
      { localeId, synonyms: 'dropped one' },
    ]);
    const kept = sets.find(({ synonyms }) => synonyms === 'kept one')!;
    const dropped = sets.find(({ synonyms }) => synonyms === 'dropped one')!;

    await adminLocaleService.setFoodBuilders(id, [
      {
        localeId,
        code: 'FB-SYN-1',
        icon: null,
        variant: 'flat',
        type: 'recipe',
        name: 'keeps',
        label: { en: 'Keeps' },
        triggerWord: 'keeps',
        synonymSetId: kept.id,
        exclusive: false,
        steps: [],
      },
      {
        localeId,
        code: 'FB-SYN-2',
        icon: null,
        variant: 'flat',
        type: 'recipe',
        name: 'loses',
        label: { en: 'Loses' },
        triggerWord: 'loses',
        synonymSetId: dropped.id,
        exclusive: false,
        steps: [],
      },
    ]);

    await adminLocaleService.bulkUpdateSynonymSets(localeId, [
      { synonyms: 'kept one' },
      { synonyms: 'new one' },
    ], 'overwrite');

    const [keeps, loses] = await Promise.all([
      FoodBuilder.findOne({
        where: { localeId, triggerWord: 'keeps' },
      }),
      FoodBuilder.findOne({
        where: { localeId, triggerWord: 'loses' },
      }),
    ]);

    expect(keeps?.synonymSetId).not.toBe(kept.id);
    expect((await SynonymSet.findByPk(keeps!.synonymSetId!))?.synonyms).toBe('kept one');
    expect(loses?.synonymSetId).toBeNull();
  });
};
