import { initServer } from '@ts-rest/express';

import { contract } from '@intake24/common/contracts';
import { SystemLocale } from '@intake24/db';

export function localFood() {
  return initServer().router(contract.admin.fdbs.localFood, {
    readEnabledFoods: async ({ params: { localeId }, req }) => {
      const { aclService, localFoodsService } = req.scope.cradle;

      await aclService.findAndCheckRecordAccess(SystemLocale, 'food-list', {
        attributes: ['code'],
        where: { code: localeId },
      });

      const codes = await localFoodsService.getFoodCodes(localeId);

      return { status: 200, body: codes };
    },
    store: async ({ body, query, params: { localeId }, req }) => {
      const { aclService, cache, localFoodsService } = req.scope.cradle;

      await aclService.findAndCheckRecordAccess(SystemLocale, 'food-list:edit', {
        attributes: ['code'],
        where: { code: localeId },
      });

      const created = await localFoodsService.create(localeId, body, query);
      const status = created ? 201 : 200;
      await cache.setAdd('locales-index', localeId);

      if (!query.return)
        return { status, body: undefined };

      const food = await localFoodsService.read(localeId, body.code);

      return { status, body: food };
    },
    read: async ({ params: { localeId, foodId }, req }) => {
      const { aclService, localFoodsService } = req.scope.cradle;

      await aclService.findAndCheckRecordAccess(SystemLocale, 'food-list', {
        attributes: ['code'],
        where: { code: localeId },
      });

      const food = await localFoodsService.read(localeId, foodId);

      return { status: 200, body: food };
    },
  });
}
