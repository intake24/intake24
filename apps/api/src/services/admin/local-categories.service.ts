import type { Kysely } from 'kysely';

import type { IoC } from '@intake24/api/ioc';
import type { PortionSizeMethod } from '@intake24/common/surveys';
import type {
  CreateCategoryRequest,
  SimpleCategoryEntry,
  UpdateCategoryRequest,
} from '@intake24/common/types/http/admin';
import type { FoodsDB } from '@intake24/db';

import { randomUUID } from 'node:crypto';

import { ConflictError, NotFoundError, ValidationError } from '@intake24/api/http/errors';
import { toSimpleName } from '@intake24/api/util';

function localCategoriesService({ kyselyDb }: Pick<IoC, 'kyselyDb'>) {
  async function updateParentCategories(categoryId: string, localeId: string, parentCategoryCodes: string[], transaction: Kysely<FoodsDB>) {
    await transaction
      .deleteFrom('categoriesCategories')
      .where('subCategoryId', '=', categoryId)
      .execute();

    if (!parentCategoryCodes.length)
      return;

    const parents = await transaction
      .selectFrom('categories')
      .select(['id', 'code'])
      .where('localeId', '=', localeId)
      .where('code', 'in', parentCategoryCodes)
      .execute();

    if (parents.length !== new Set(parentCategoryCodes).size) {
      throw ValidationError.from({
        path: 'parentCategories',
        i18n: { type: 'exists._' },
      });
    }

    await transaction
      .insertInto('categoriesCategories')
      .values(parents.map(({ id }) => ({ categoryId: id, subCategoryId: categoryId })))
      .execute();
  }

  async function updatePortionSizeMethods(categoryId: string, methods: PortionSizeMethod[], transaction: Kysely<FoodsDB>): Promise<void> {
    await transaction
      .deleteFrom('categoryPortionSizeMethods')
      .where('categoryId', '=', categoryId)
      .execute();

    if (methods.length > 0) {
      await transaction
        .insertInto('categoryPortionSizeMethods')
        .values(
          methods.map((m, index) => ({
            categoryId,
            method: m.method,
            description: m.description,
            pathways: m.pathways,
            conversionFactor: m.conversionFactor,
            orderBy: index,
            parameters: m.parameters,
          })),
        )
        .execute();
    }
  }

  const create = async (localeId: string, request: CreateCategoryRequest): Promise<void> => {
    await kyselyDb.foods.contextTransaction(async (t) => {
      try {
        const { id: categoryId } = await t
          .insertInto('categories')
          .values({
            version: request.version || randomUUID(),
            localeId,
            code: request.code,
            englishName: request.englishName,
            name: request.name,
            simpleName: toSimpleName(request.name)!,
            hidden: request.hidden,
            tags: request.tags,
          })
          .returning('id')
          .executeTakeFirstOrThrow();

        await updatePortionSizeMethods(categoryId, request.portionSizeMethods, t);

        if (request.parentCategories)
          await updateParentCategories(categoryId, localeId, request.parentCategories, t);

        await t
          .insertInto('categoryAttributes')
          .values({
            categoryId,
            sameAsBeforeOption: request.attributes.sameAsBeforeOption,
            readyMealOption: request.attributes.readyMealOption,
            reasonableAmount: request.attributes.reasonableAmount,
            useInRecipes: request.attributes.useInRecipes,
          })
          .execute();
      }
      catch (e: any) {
        if (e.code === '23505')
          throw new ConflictError();
        else throw e;
      }
    });
  };

  const update = async (
    categoryCode: string,
    localeId: string,
    version: string,
    request: UpdateCategoryRequest,
  ): Promise<void> => {
    await kyselyDb.foods.contextTransaction(async (t) => {
      const result = await t
        .updateTable('categories')
        .set({
          version: randomUUID(),
          localeId,
          englishName: request.englishName,
          name: request.name,
          simpleName: toSimpleName(request.name)!,
          hidden: request.hidden,
          tags: request.tags,
        })
        .where('localeId', '=', localeId)
        .where('code', '=', categoryCode)
        .where('version', '=', version)
        .returning('id')
        .executeTakeFirst();

      if (result === undefined)
        throw new NotFoundError();

      await updatePortionSizeMethods(result.id, request.portionSizeMethods, t);

      if (request.parentCategories)
        await updateParentCategories(result.id, localeId, request.parentCategories, t);

      if (
        request.attributes.sameAsBeforeOption
        || request.attributes.readyMealOption
        || request.attributes.reasonableAmount
        || request.attributes.useInRecipes
      ) {
        await t
          .updateTable('categoryAttributes')
          .set({
            sameAsBeforeOption: request.attributes.sameAsBeforeOption,
            readyMealOption: request.attributes.readyMealOption,
            reasonableAmount: request.attributes.reasonableAmount,
            useInRecipes: request.attributes.useInRecipes,
          })
          .where('categoryId', '=', result.id)
          .execute();
      }
    });
  };

  const read = async (localeId: string, categoryCode: string): Promise<SimpleCategoryEntry> => {
    return await kyselyDb.foods.contextTransaction(async (t) => {
      const categoryRow = await t
        .selectFrom('categories')
        .select([
          'id',
          'code',
          'englishName',
          'name',
          'version',
        ])
        .where('localeId', '=', localeId)
        .where('code', '=', categoryCode)
        .executeTakeFirst();

      if (categoryRow === undefined)
        throw new NotFoundError();

      const parentCategoryRows = await t
        .selectFrom('categoriesCategories')
        .innerJoin('categories', 'categories.id', 'categoriesCategories.categoryId')
        .select('categories.code')
        .where('categoriesCategories.subCategoryId', '=', categoryRow.id)
        .orderBy('categories.code', 'asc')
        .execute();

      const portionSizeRows = await t
        .selectFrom('categoryPortionSizeMethods')
        .select([
          'method',
          'description',
          'pathways',
          'conversionFactor',
          'orderBy',
          'parameters',
        ])
        .where('categoryId', '=', categoryRow.id)
        .execute();

      const portionSizeMethods: PortionSizeMethod[] = portionSizeRows.map(row => ({
        method: row.method,
        conversionFactor: row.conversionFactor,
        description: row.description,
        pathways: row.pathways,
        orderBy: row.orderBy,
        parameters: row.parameters as any /* unsafe! */,
      }));

      return {
        id: categoryRow.id,
        localeId,
        code: categoryRow.code,
        version: categoryRow.version,
        name: categoryRow.name,
        parentCategories: parentCategoryRows.map(r => r.code),
        portionSizeMethods,
      };
    });
  };
  return {
    create,
    update,
    read,
  };
}

export default localCategoriesService;

export type LocalCategoriesService = ReturnType<typeof localCategoriesService>;
