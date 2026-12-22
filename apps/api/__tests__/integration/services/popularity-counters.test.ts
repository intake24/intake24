import { suite } from '@intake24/api-tests/integration/helpers';
import ioc from '@intake24/api/ioc';
import { PAOccurrence, PopularityCounter } from '@intake24/db';

export default () => {
  it('should not lose increments under concurrent updates', async () => {
    const { popularityCountersService } = ioc.cradle;
    const { code: localeId } = suite.data.system.Locale;
    const foodCodes = ['PC-TST-B', 'PC-TST-A', 'PC-TST-B'];

    await Promise.all(Array.from({ length: 5 }, () => Promise.all([
      popularityCountersService.updateGlobalCounters(foodCodes),
      popularityCountersService.updateLocalCounters(localeId, foodCodes),
    ])));

    const [global, local] = await Promise.all([
      PopularityCounter.findAll({
        where: {
          foodCode: ['PC-TST-A', 'PC-TST-B'],
        },
        order: [
          ['foodCode', 'ASC'],
        ],
      }),
      PAOccurrence.findAll({
        where: {
          localeId,
          foodCode: ['PC-TST-A', 'PC-TST-B'],
        },
        order: [
          ['foodCode', 'ASC'],
        ],
      }),
    ]);

    expect(global.map(({ foodCode, counter }) => [foodCode, counter])).toEqual([
      ['PC-TST-A', 5],
      ['PC-TST-B', 10],
    ]);
    expect(local.map(({ foodCode, occurrences }) => [foodCode, occurrences])).toEqual([
      ['PC-TST-A', 5],
      ['PC-TST-B', 10],
    ]);
  });
};
