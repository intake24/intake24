import { initServer } from '@ts-rest/express';

import { ConflictError } from '@intake24/api/http/errors';
import { anyPermission } from '@intake24/api/http/middleware';
import { contract } from '@intake24/common/contracts';
import { SystemLocale } from '@intake24/db';

export function localCategory() {
  // TODO: set up dedicated resource permission name?
  const middleware = [
    anyPermission('locales', 'survey-schemes'),
  ];

  return initServer().router(contract.admin.fdbs.localCategory, {
    store: {
      middleware,
      handler: async ({ body, params: { localeId }, req }) => {
        const { aclService, cache, localCategoriesService } = req.scope.cradle;

        await aclService.findAndCheckRecordAccess(SystemLocale, 'food-list:edit', {
          attributes: ['code'],
          where: { code: localeId },
        });

        try {
          await localCategoriesService.create(localeId, body);
        }
        catch (err) {
          if (!(err instanceof ConflictError))
            throw err;

          const existing = await localCategoriesService.read(localeId, body.code);
          return { status: 409, body: existing };
        }

        await cache.setAdd('locales-index', localeId);

        return { status: 201, body: undefined };
      },
    },
    read: {
      middleware,
      handler: async ({ params: { localeId, categoryId }, req }) => {
        const { aclService, localCategoriesService } = req.scope.cradle;

        await aclService.findAndCheckRecordAccess(SystemLocale, 'food-list', {
          attributes: ['code'],
          where: { code: localeId },
        });

        const category = await localCategoriesService.read(localeId, categoryId);

        return { status: 200, body: category };
      },
    },
    update: {
      middleware,
      handler: async ({ body, query: { version }, params: { localeId, categoryId }, req }) => {
        const { aclService, cache, localCategoriesService } = req.scope.cradle;

        await aclService.findAndCheckRecordAccess(SystemLocale, 'food-list:edit', {
          attributes: ['code'],
          where: { code: localeId },
        });

        await localCategoriesService.update(categoryId, localeId, version, body);
        await cache.setAdd('locales-index', localeId);

        return { status: 204, body: undefined };
      },
    },
  });
}
