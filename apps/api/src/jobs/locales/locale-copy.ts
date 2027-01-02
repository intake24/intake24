import type { Job } from 'bullmq';
import type { Transaction } from 'kysely';

import type { IoC } from '@intake24/api/ioc';
import type { LocaleCopyFoodsSubTasks, LocaleCopySystemSubTasks } from '@intake24/common/types';
import type { FoodsDB, SystemDB } from '@intake24/db';

import { NotFoundError } from '@intake24/api/http/errors';
import { SystemLocale } from '@intake24/db';

import BaseJob from '../job';

export type TransactionOps<T extends FoodsDB | SystemDB> = {
  trx: Transaction<T>;
  code: string;
  sourceCode: string;
};

export default class LocaleCopy extends BaseJob<'LocaleCopy'> {
  readonly name = 'LocaleCopy';

  private cache;
  private kyselyDb;

  constructor({ cache, kyselyDb, logger }: Pick<IoC, 'cache' | 'kyselyDb' | 'logger'>) {
    super({ logger });

    this.cache = cache;
    this.kyselyDb = kyselyDb;
  }

  /**
   * Run the task
   *
   * @param {Job} job
   * @returns {Promise<void>}
   * @memberof LocaleFoods
   */
  public async run(job: Job): Promise<void> {
    this.init(job);

    this.logger.debug('Job started.');

    await this.copyData();

    this.logger.debug('Job finished.');
  }

  private async copyData() {
    const { localeId, sourceLocaleId, subTasks } = this.params;
    if (!subTasks.length) {
      this.logger.info('No subtasks to run.');
      return;
    }

    const [locale, sourceLocale] = await Promise.all([
      SystemLocale.findByPk(localeId, {
        attributes: ['code'],
      }),
      SystemLocale.findByPk(sourceLocaleId, {
        attributes: ['code'],
      }),
    ]);
    if (!locale)
      throw new NotFoundError(`Job ${this.name}: Locale not found (${localeId}).`);

    if (!sourceLocale)
      throw new NotFoundError(`Job ${this.name}: Source locale not found (${sourceLocaleId}).`);

    const { code } = locale;
    const { code: sourceCode } = sourceLocale;

    if (code === sourceCode)
      throw new Error(`Job ${this.name}: Source and target locale are the same (${code}).`);

    const foodsPriorityTasks: ('categories' | 'foods' | 'synonymSets')[] = [];
    const foodsTasks: LocaleCopyFoodsSubTasks[] = [];
    const systemTasks: LocaleCopySystemSubTasks[] = [];

    this.params.subTasks.forEach((task) => {
      if (['searchPopularity', 'searchFixedRanking'].includes(task)) {
        systemTasks.push(task as LocaleCopySystemSubTasks);
      }
      else if (['categories', 'foods', 'synonymSets'].includes(task)) {
        foodsPriorityTasks.push(task as 'categories' | 'foods' | 'synonymSets');
      }
      else {
        foodsTasks.push(task as LocaleCopyFoodsSubTasks);
      }
    });

    if (foodsPriorityTasks.length || foodsTasks.length) {
      await this.kyselyDb.foods.contextTransaction(async (trx) => {
        if (foodsPriorityTasks.includes('categories'))
          await this.categories({ trx, code, sourceCode });
        if (foodsPriorityTasks.includes('foods'))
          await this.foods({ trx, code, sourceCode });
        if (foodsPriorityTasks.includes('synonymSets'))
          await this.synonymSets({ trx, code, sourceCode });

        if (foodsTasks.length)
          await Promise.all(foodsTasks.map(subTask => this[subTask]({ trx, code, sourceCode })));
      });
    }

    if (systemTasks.length) {
      await this.kyselyDb.system.contextTransaction(async (trx) => {
        await Promise.all(systemTasks.map(subTask => this[subTask]({ trx, code, sourceCode })));
      });
    }

    await this.cache.setAdd('locales-index', code);
  }

  private async brands({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx
      .deleteFrom('brands')
      .using('foods')
      .whereRef('foods.id', '=', 'brands.foodId')
      .where('foods.localeId', '=', code)
      .executeTakeFirst();

    this.logger.debug(`Number of brands cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('brands')
      .columns(['foodId', 'name'])
      .expression(eb => eb
        .selectFrom('brands')
        .innerJoin(
          'foods as f1',
          join => join
            .onRef('f1.id', '=', 'brands.foodId')
            .on('f1.localeId', '=', sourceCode),
        )
        .innerJoin(
          'foods as f2',
          join => join
            .onRef('f2.code', '=', 'f1.code')
            .on('f2.localeId', '=', code),
        )
        .select(['f2.id', 'brands.name'])
        .orderBy('brands.id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of brands created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async categories({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('categories').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of categories cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('categories')
      .columns([
        'code',
        'localeId',
        'englishName',
        'name',
        'simpleName',
        'icon',
        'hidden',
        'tags',
        'version',
      ])
      .expression(eb => eb
        .selectFrom('categories')
        .select(eb => [
          'code',
          eb.val(code).as('localeId'),
          'englishName',
          'name',
          'simpleName',
          'icon',
          'hidden',
          'tags',
          'version',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of categories created: ${insResult.numInsertedOrUpdatedRows}`);

    const insLinksResult = await trx.insertInto('categoriesCategories')
      .columns(['categoryId', 'subCategoryId'])
      .expression(eb => eb
        .selectFrom('categoriesCategories as cc')
        .innerJoin(
          'categories as cSource',
          join => join
            .onRef('cSource.id', '=', 'cc.categoryId')
            .on('cSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'categories as cTarget',
          join => join
            .onRef('cTarget.code', '=', 'cSource.code')
            .on('cTarget.localeId', '=', code),
        )
        .innerJoin(
          'categories as cSubSource',
          join => join
            .onRef('cSubSource.id', '=', 'cc.subCategoryId')
            .on('cSubSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'categories as cSubTarget',
          join => join
            .onRef('cSubTarget.code', '=', 'cSubSource.code')
            .on('cSubTarget.localeId', '=', code),
        )
        .select(['cTarget.id', 'cSubTarget.id'])
        .orderBy('cc.categoryId')
        .orderBy('cc.subCategoryId'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of category links created: ${insLinksResult.numInsertedOrUpdatedRows}`);

    const psmResult = await trx.insertInto('categoryPortionSizeMethods')
      .columns([
        'categoryId',
        'method',
        'description',
        'pathways',
        'conversionFactor',
        'orderBy',
        'parameters',
      ])
      .expression(eb => eb
        .selectFrom('categoryPortionSizeMethods as cpsm')
        .innerJoin(
          'categories as cSource',
          join => join
            .onRef('cSource.id', '=', 'cpsm.categoryId')
            .on('cSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'categories as cTarget',
          join => join
            .onRef('cTarget.code', '=', 'cSource.code')
            .on('cTarget.localeId', '=', code),
        )
        .select([
          'cTarget.id',
          'cpsm.method',
          'cpsm.description',
          'cpsm.pathways',
          'cpsm.conversionFactor',
          'cpsm.orderBy',
          'cpsm.parameters',
        ])
        .orderBy('cpsm.id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of category portion size methods created: ${psmResult.numInsertedOrUpdatedRows}`);
  }

  private async foods({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('foods').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of foods cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('foods')
      .columns([
        'code',
        'localeId',
        'englishName',
        'name',
        'simpleName',
        'icon',
        'altNames',
        'tags',
        'version',
      ])
      .expression(eb => eb
        .selectFrom('foods')
        .select(eb => [
          'code',
          eb.val(code).as('localeId'),
          'englishName',
          'name',
          'simpleName',
          'icon',
          'altNames',
          'tags',
          'version',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of foods created: ${insResult.numInsertedOrUpdatedRows}`);

    const insLinksResult = await trx.insertInto('foodsCategories')
      .columns(['foodId', 'categoryId'])
      .expression(eb => eb
        .selectFrom('foodsCategories as fc')
        .innerJoin(
          'foods as fSource',
          join => join
            .onRef('fSource.id', '=', 'fc.foodId')
            .on('fSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'foods as fTarget',
          join => join
            .onRef('fTarget.code', '=', 'fSource.code')
            .on('fTarget.localeId', '=', code),
        )
        .innerJoin(
          'categories as cSource',
          join => join
            .onRef('cSource.id', '=', 'fc.categoryId')
            .on('cSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'categories as cTarget',
          join => join
            .onRef('cTarget.code', '=', 'cSource.code')
            .on('cTarget.localeId', '=', code),
        )
        .select(['fTarget.id', 'cTarget.id'])
        .orderBy('fc.foodId')
        .orderBy('fc.categoryId'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of food links created: ${insLinksResult.numInsertedOrUpdatedRows}`);

    const psmResult = await trx.insertInto('foodPortionSizeMethods')
      .columns([
        'foodId',
        'method',
        'description',
        'pathways',
        'conversionFactor',
        'orderBy',
        'parameters',
      ])
      .expression(eb => eb
        .selectFrom('foodPortionSizeMethods as fpsm')
        .innerJoin(
          'foods as fSource',
          join => join
            .onRef('fSource.id', '=', 'fpsm.foodId')
            .on('fSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'foods as fTarget',
          join => join
            .onRef('fTarget.code', '=', 'fSource.code')
            .on('fTarget.localeId', '=', code),
        )
        .select([
          'fTarget.id',
          'fpsm.method',
          'fpsm.description',
          'fpsm.pathways',
          'fpsm.conversionFactor',
          'fpsm.orderBy',
          'fpsm.parameters',
        ])
        .orderBy('fpsm.id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of food portion size methods created: ${psmResult.numInsertedOrUpdatedRows}`);

    const npResult = await trx.insertInto('foodsNutrients')
      .columns(['foodId', 'nutrientTableRecordId'])
      .expression(eb => eb
        .selectFrom('foodsNutrients as fn')
        .innerJoin(
          'foods as fSource',
          join => join
            .onRef('fSource.id', '=', 'fn.foodId')
            .on('fSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'foods as fTarget',
          join => join
            .onRef('fTarget.code', '=', 'fSource.code')
            .on('fTarget.localeId', '=', code),
        )
        .select(['fTarget.id', 'fn.nutrientTableRecordId'])
        .orderBy('fn.foodId'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of food nutrient links created: ${npResult.numInsertedOrUpdatedRows}`);
  }

  private async associatedFoods({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx
      .deleteFrom('associatedFoods')
      .using('foods')
      .whereRef('foods.id', '=', 'associatedFoods.foodId')
      .where('foods.localeId', '=', code)
      .executeTakeFirst();
    this.logger.debug(`Number of associated foods cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('associatedFoods')
      .columns([
        'foodId',
        'associatedFoodCode',
        'associatedCategoryCode',
        'text',
        'linkAsMain',
        'genericName',
        'orderBy',
        'multiple',
      ])
      .expression(eb => eb
        .selectFrom('associatedFoods as af')
        .innerJoin(
          'foods as fSource',
          join => join
            .onRef('fSource.id', '=', 'af.foodId')
            .on('fSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'foods as fTarget',
          join => join
            .onRef('fTarget.code', '=', 'fSource.code')
            .on('fTarget.localeId', '=', code),
        )
        .select([
          'fTarget.id',
          'associatedFoodCode',
          'associatedCategoryCode',
          'text',
          'linkAsMain',
          'genericName',
          'orderBy',
          'multiple',
        ])
        .orderBy('af.id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of associated foods created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async attributes({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const categoriesDelResult = await trx
      .deleteFrom('categoryAttributes')
      .using('categories')
      .whereRef('categories.id', '=', 'categoryAttributes.categoryId')
      .where('categories.localeId', '=', code)
      .executeTakeFirst();
    this.logger.debug(`Number of category attributes cleared: ${categoriesDelResult.numDeletedRows}`);

    const categoriesInsResult = await trx.insertInto('categoryAttributes')
      .columns([
        'categoryId',
        'readyMealOption',
        'reasonableAmount',
        'sameAsBeforeOption',
        'useInRecipes',
      ])
      .expression(eb => eb
        .selectFrom('categoryAttributes as ca')
        .innerJoin(
          'categories as cSource',
          join => join
            .onRef('cSource.id', '=', 'ca.categoryId')
            .on('cSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'categories as cTarget',
          join => join
            .onRef('cTarget.code', '=', 'cSource.code')
            .on('cTarget.localeId', '=', code),
        )
        .select([
          'cTarget.id',
          'readyMealOption',
          'reasonableAmount',
          'sameAsBeforeOption',
          'useInRecipes',
        ])
        .orderBy('ca.categoryId'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of category attributes created: ${categoriesInsResult.numInsertedOrUpdatedRows}`);

    const foodsDelResult = await trx
      .deleteFrom('foodAttributes')
      .using('foods')
      .whereRef('foods.id', '=', 'foodAttributes.foodId')
      .where('foods.localeId', '=', code)
      .executeTakeFirst();
    this.logger.debug(`Number of food attributes cleared: ${foodsDelResult.numDeletedRows}`);

    const foodsInsResult = await trx.insertInto('foodAttributes')
      .columns([
        'foodId',
        'readyMealOption',
        'reasonableAmount',
        'sameAsBeforeOption',
        'useInRecipes',
      ])
      .expression(eb => eb
        .selectFrom('foodAttributes as fa')
        .innerJoin(
          'foods as fSource',
          join => join
            .onRef('fSource.id', '=', 'fa.foodId')
            .on('fSource.localeId', '=', sourceCode),
        )
        .innerJoin(
          'foods as fTarget',
          join => join
            .onRef('fTarget.code', '=', 'fSource.code')
            .on('fTarget.localeId', '=', code),
        )
        .select([
          'fTarget.id',
          'readyMealOption',
          'reasonableAmount',
          'sameAsBeforeOption',
          'useInRecipes',
        ])
        .orderBy('fa.foodId'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of food attributes created: ${foodsInsResult.numInsertedOrUpdatedRows}`);
  }

  private async splitLists({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('splitLists').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of split lists cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('splitLists')
      .columns(['localeId', 'firstWord', 'words'])
      .expression(eb => eb
        .selectFrom('splitLists')
        .select(eb => [
          eb.val(code).as('localeId'),
          'firstWord',
          'words',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of split lists created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async splitWords({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('splitWords').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of split words cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('splitWords')
      .columns(['localeId', 'words'])
      .expression(eb => eb
        .selectFrom('splitWords')
        .select(eb => [
          eb.val(code).as('localeId'),
          'words',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of split words created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async standardUnits({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('standardUnits').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of standard units cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('standardUnits')
      .columns([
        'code',
        'localeId',
        'name',
        'icon',
        'estimateIn',
        'howMany',
      ])
      .expression(eb => eb
        .selectFrom('standardUnits')
        .select(eb => [
          'code',
          eb.val(code).as('localeId'),
          'name',
          'icon',
          'estimateIn',
          'howMany',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of standard units created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async synonymSets({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('synonymSets').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of synonym sets cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('synonymSets')
      .columns(['localeId', 'synonyms'])
      .expression(eb => eb
        .selectFrom('synonymSets')
        .select(eb => [
          eb.val(code).as('localeId'),
          'synonyms',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of synonym sets created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async foodBuilders({ trx, code, sourceCode }: TransactionOps<FoodsDB>) {
    const delResult = await trx.deleteFrom('foodBuilders').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of food builders cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('foodBuilders')
      .columns([
        'code',
        'localeId',
        'type',
        'name',
        'label',
        'icon',
        'triggerWord',
        'synonymSetId',
        'exclusive',
        'steps',
        'variant',
        'createdAt',
        'updatedAt',
      ])
      .expression(eb => eb
        .selectFrom('foodBuilders')
        .select(eb => [
          'code',
          eb.val(code).as('localeId'),
          'type',
          'name',
          'label',
          'icon',
          'triggerWord',
          eb.selectFrom('synonymSets as ssSource')
            .innerJoin('synonymSets as ssTarget', join => join
              .onRef('ssTarget.synonyms', '=', 'ssSource.synonyms')
              .on('ssTarget.localeId', '=', code))
            .select(eb => eb.fn.min('ssTarget.id').as('id'))
            .whereRef('ssSource.id', '=', 'foodBuilders.synonymSetId')
            .as('synonymSetId'),
          'exclusive',
          'steps',
          'variant',
          eb.val(new Date()).as('createdAt'),
          eb.val(new Date()).as('updatedAt'),
        ])
        .where('foodBuilders.localeId', '=', sourceCode)
        .orderBy('foodBuilders.id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of food builders created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async searchFixedRanking({ trx, code, sourceCode }: TransactionOps<SystemDB>) {
    const delResult = await trx.deleteFrom('fixedFoodRanking').where('localeId', '=', code).executeTakeFirst();
    this.logger.debug(`Number of fixed food rankings cleared: ${delResult.numDeletedRows}`);

    const insResult = await trx.insertInto('fixedFoodRanking')
      .columns(['foodCode', 'localeId', 'rank'])
      .expression(eb => eb
        .selectFrom('fixedFoodRanking')
        .select(eb => [
          'foodCode',
          eb.val(code).as('localeId'),
          'rank',
        ])
        .where('localeId', '=', sourceCode)
        .orderBy('id'),
      )
      .executeTakeFirst();

    this.logger.debug(`Number of fixed food rankings created: ${insResult.numInsertedOrUpdatedRows}`);
  }

  private async searchPopularity({ trx, code, sourceCode }: TransactionOps<SystemDB>) {
    const [delOne, delTwo, delThree] = await Promise.all([
      trx.deleteFrom('pairwiseAssociationsOccurrences').where('localeId', '=', code).executeTakeFirst(),
      trx.deleteFrom('pairwiseAssociationsCoOccurrences').where('localeId', '=', code).executeTakeFirst(),
      trx.deleteFrom('pairwiseAssociationsTransactionsCount').where('localeId', '=', code).executeTakeFirst(),
    ]);
    this.logger.debug(`Number of PA occurrences cleared: ${delOne.numDeletedRows}`);
    this.logger.debug(`Number of PA co-occurrences cleared: ${delTwo.numDeletedRows}`);
    this.logger.debug(`Number of PA transactions cleared: ${delThree.numDeletedRows}`);

    const [insOne, insTwo, insThree] = await Promise.all([
      trx.insertInto('pairwiseAssociationsOccurrences')
        .columns([
          'localeId',
          'foodCode',
          'occurrences',
          'multiplier',
        ])
        .expression(eb => eb
          .selectFrom('pairwiseAssociationsOccurrences')
          .select(eb => [
            eb.val(code).as('localeId'),
            'foodCode',
            'occurrences',
            'multiplier',
          ])
          .where('localeId', '=', sourceCode)
          .orderBy('foodCode'),
        )
        .executeTakeFirst(),
      trx.insertInto('pairwiseAssociationsCoOccurrences')
        .columns([
          'localeId',
          'antecedentFoodCode',
          'consequentFoodCode',
          'occurrences',
        ])
        .expression(eb => eb
          .selectFrom('pairwiseAssociationsCoOccurrences')
          .select(eb => [
            eb.val(code).as('localeId'),
            'antecedentFoodCode',
            'consequentFoodCode',
            'occurrences',
          ])
          .where('localeId', '=', sourceCode)
          .orderBy('antecedentFoodCode'),
        )
        .executeTakeFirst(),
      trx.insertInto('pairwiseAssociationsTransactionsCount')
        .columns(['localeId', 'transactionsCount'])
        .expression(eb => eb
          .selectFrom('pairwiseAssociationsTransactionsCount')
          .select(eb => [
            eb.val(code).as('localeId'),
            'transactionsCount',
          ])
          .where('localeId', '=', sourceCode),
        )
        .executeTakeFirst(),
    ]);

    this.logger.debug(`Number of PA occurrences created: ${insOne.numInsertedOrUpdatedRows}`);
    this.logger.debug(`Number of PA co-occurrences created: ${insTwo.numInsertedOrUpdatedRows}`);
    this.logger.debug(`Number of PA transactions created: ${insThree.numInsertedOrUpdatedRows}`);
  }
}
