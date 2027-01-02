import type { AppRoute, AppRouter } from '@ts-rest/core';
import type { TsRestRequest } from '@ts-rest/express';
import type { ModelStatic, WhereOptions } from 'sequelize';

import type { PaginateOptions } from '@intake24/db';

import { initServer } from '@ts-rest/express';
import { pick } from 'lodash-es';
import multer from 'multer';
import { col, fn, Op } from 'sequelize';

import languageBackends from '@intake24/api/food-index/language-backends';
import { ForbiddenError, NotFoundError, ValidationError } from '@intake24/api/http/errors';
import { permission } from '@intake24/api/http/middleware';
import { requireCsvUploadPath } from '@intake24/api/http/requests/util';
import { localeResponse } from '@intake24/api/http/responses/admin';
import { unique } from '@intake24/api/http/rules';
import ioc from '@intake24/api/ioc';
import { contract } from '@intake24/common/contracts';
import { jobRequiresFile } from '@intake24/common/types';
import { FoodsLocale, Language, securableScope, SystemLocale } from '@intake24/db';

async function uniqueMiddleware(value: any, { localeId, field }: { localeId?: string; field: string }) {
  const where: WhereOptions = localeId
    ? {
        id: { [Op.ne]: localeId },
      }
    : {};

  if (!(await unique({
    model: SystemLocale,
    condition: { field, value },
    options: { where },
  }))) {
    throw ValidationError.from({
      code: '$unique',
      path: field,
      i18n: { type: 'unique._' },
    });
  }
}

async function checkVisibility<T extends AppRoute | AppRouter>(values: Partial<Record<'respondentLanguageId' | 'adminLanguageId', string | null | undefined>>, req: TsRestRequest<T>, locale?: SystemLocale) {
  const models: Record<string, ModelStatic<any>> = {
    respondentLanguageId: Language,
    adminLanguageId: Language,
  };

  for (const [key, value] of Object.entries(values)) {
    const keyName = key as 'respondentLanguageId' | 'adminLanguageId';
    const model = models[keyName];

    if (!value || (locale && locale[keyName] === value) || !model)
      continue;

    try {
      await req.scope.cradle.aclService.findAndCheckVisibility(
        model,
        'use',
        {
          attributes: ['id', 'ownerId', 'visibility'],
          where: { code: value },
        },
      );
    }
    catch {
      throw ValidationError.from({
        code: '$restricted',
        path: key,
        i18n: { type: 'restricted._' },
      });
    }
  }
}

export function locale() {
  const upload = multer({ dest: ioc.cradle.fsConfig.local.uploads });

  return initServer().router(contract.admin.locale.locale, {
    browse: {
      middleware: [
        permission('locales'),
      ],
      handler: async ({ query, req }) => {
        const {
          aclService,
          user: { userId },
        } = req.scope.cradle;

        const paginateOptions: PaginateOptions = {
          query,
          columns: ['code', 'englishName', 'localName'],
          order: [
            [
              fn('lower', col('Locale.code')),
              'ASC',
            ],
          ],
        };

        if (await aclService.hasPermission('locales:browse')) {
          const locales = await SystemLocale.paginate(paginateOptions);
          return { status: 200, body: locales };
        }

        const locales = await SystemLocale.paginate({
          ...paginateOptions,
          where: {
            [Op.or]: {
              ownerId: userId,
              '$securables.action$': ['read', 'edit', 'delete'],
            },
          },
          ...securableScope(userId),
          subQuery: false,
        });

        return { status: 200, body: locales };
      },
    },
    store: {
      middleware: [
        permission('locales:create'),
      ],
      handler: async ({ body, req }) => {
        await Promise.all([
          uniqueMiddleware(body.code, { field: 'code' }),
          uniqueMiddleware(body.englishName, { field: 'englishName' }),
          uniqueMiddleware(body.localName, { field: 'localName' }),
          checkVisibility(pick(body, ['respondentLanguageId', 'adminLanguageId']), req),
        ]);

        const { userId } = req.scope.cradle.user;

        const { code, ...rest } = body;
        const foodsInput = { id: code, ...rest };

        const [locale] = await Promise.all([
          SystemLocale.create({ ...body, ownerId: userId }),
          FoodsLocale.create(foodsInput),
        ]);

        if (body.foodIndexEnabled)
          await req.scope.cradle.cache.setAdd('locales-index', locale.code);

        return {
          status: 201,
          body: localeResponse(locale),
        };
      },
    },
    refs: {
      middleware: [
        permission('locales'),
      ],
      handler: async () => {
        const foodIndexLanguageBackends = Object.entries(languageBackends).map(([id, { name }]) => ({
          id,
          name,
        }));

        return {
          status: 200,
          body: { foodIndexLanguageBackends },
        };
      },
    },
    read: {
      middleware: [
        permission('locales'),
      ],
      handler: async ({ params: { localeId }, req }) => {
        const locale = await req.scope.cradle.aclService.findAndCheckRecordAccess(SystemLocale, 'read', {
          where: { id: localeId },
          include: [
            { association: 'adminLanguage' },
            { association: 'respondentLanguage' },
          ],
        });

        return {
          status: 200,
          body: localeResponse(locale),
        };
      },
    },
    getByCode: {
      middleware: [
        permission('locales'),
      ],
      handler: async ({ params: { code }, req }) => {
        const locale = await req.scope.cradle.aclService.findAndCheckRecordAccess(SystemLocale, 'read', {
          where: { code },
        });

        return {
          status: 200,
          body: localeResponse(locale),
        };
      },
    },
    update: {
      middleware: [
        permission('locales'),
      ],
      handler: async ({ body, params: { localeId }, req }) => {
        await Promise.all([
          uniqueMiddleware(body.englishName, { field: 'englishName', localeId }),
          uniqueMiddleware(body.localName, { field: 'localName', localeId }),
          checkVisibility(pick(body, ['respondentLanguageId', 'adminLanguageId']), req),
        ]);

        const { aclService } = req.scope.cradle;

        const systemLocale = await aclService.findAndCheckRecordAccess(SystemLocale, 'edit', {
          where: { id: localeId },
          include: [
            { association: 'adminLanguage' },
            { association: 'respondentLanguage' },
          ],
        });
        const foodsLocale = await FoodsLocale.findByPk(systemLocale.code);
        if (!foodsLocale)
          throw new NotFoundError();

        if (body.foodIndexEnabled && !systemLocale.foodIndexEnabled)
          await req.scope.cradle.cache.setAdd('locales-index', systemLocale.code);

        await Promise.all([
          systemLocale.update(body),
          foodsLocale.update(body),
        ]);

        await systemLocale.reload({
          include: [
            { association: 'adminLanguage' },
            { association: 'respondentLanguage' },
          ],
        });

        return {
          status: 200,
          body: localeResponse(systemLocale),
        };
      },
    },
    destroy: {
      middleware: [
        permission('locales'),
      ],
      handler: async ({ params: { localeId }, req }) => {
        const systemLocale = await req.scope.cradle.aclService.findAndCheckRecordAccess(SystemLocale, 'delete', {
          attributes: ['id', 'code'],
          where: { id: localeId },
          include: [
            {
              association: 'surveys',
              attributes: ['id'],
            },
          ],
        });
        const foodsLocale = await FoodsLocale.findByPk(systemLocale.code);
        if (!systemLocale.surveys || !foodsLocale)
          throw new NotFoundError();

        if (systemLocale.surveys.length)
          throw new ForbiddenError('Locale cannot be deleted. There are surveys using this locale.');

        // TODO: implement locale deletion -> check what needs to be deleted in food DB
        // Food DB locale record + all local food records
        throw new ForbiddenError('Locale cannot be deleted.');

        // await Promise.all([systemLocale.destroy(), foodsLocale.destroy()]);
        // return { status: 204, body: undefined };
      },
    },
    tasks: {
      middleware: [
        permission('locales'),
        upload.single('params[file]'),
      ],
      handler: async ({ file, params: { localeId }, body, req }) => {
        const {
          aclService,
          adminLocaleService,
          user: { userId },
        } = req.scope.cradle;

        const params = { ...body.params, localeId };
        const { type } = body;

        if ('sourceLocaleId' in params && params.sourceLocaleId === localeId) {
          throw ValidationError.from({
            path: 'params.sourceLocaleId',
            i18n: { type: 'restricted._' },
          });
        }

        if (jobRequiresFile(type)) {
          // @ts-expect-error not narrowed yet
          params.file = requireCsvUploadPath(file);
        }

        await aclService.findAndCheckRecordAccess(SystemLocale, 'tasks', {
          attributes: ['id'],
          where: { id: localeId },
        });

        const job = await adminLocaleService.queueTask({
          userId,
          type,
          params,
        });

        return { status: 200, body: job };
      },
    },
  });
}
