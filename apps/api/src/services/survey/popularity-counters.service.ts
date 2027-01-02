import type { IoC } from '@intake24/api/ioc';

import { sql } from 'kysely';

export default class PopularityCountersService {
  private readonly kyselyDb;
  private readonly logger;

  constructor({ logger, kyselyDb }: Pick<IoC, 'logger' | 'kyselyDb'>) {
    this.logger = logger;
    this.kyselyDb = kyselyDb;
  }

  // Sorted so concurrent upserts lock rows in the same order and cannot deadlock each other.
  private static countOccurrences(foodCodes: string[]): [string, number][] {
    const result: Record<string, number> = {};

    for (const code of foodCodes)
      result[code] = (result[code] ?? 0) + 1;

    return Object.entries(result).sort(([a], [b]) => a.localeCompare(b));
  }

  public async updateGlobalCounters(foodCodes: string[]): Promise<void> {
    const occurrences = PopularityCountersService.countOccurrences(foodCodes);
    if (!occurrences.length)
      return;

    await this.kyselyDb.system
      .insertInto('popularityCounters')
      .values(occurrences.map(([foodCode, counter]) => ({ foodCode, counter })))
      .onConflict(oc => oc
        .column('foodCode')
        .doUpdateSet({ counter: sql`popularity_counters.counter + excluded.counter` }))
      .execute();
  }

  /*
  This is normally done by the pairwise associations service, but the decision whether to
  implement it is still pending so handle it here for now.
  */
  public async updateLocalCounters(localeId: string, foodCodes: string[]): Promise<void> {
    const occurrences = PopularityCountersService.countOccurrences(foodCodes);
    if (!occurrences.length)
      return;

    await this.kyselyDb.system
      .insertInto('pairwiseAssociationsOccurrences')
      .values(occurrences.map(([foodCode, count]) => ({ localeId, foodCode, occurrences: count })))
      .onConflict(oc => oc
        .columns(['localeId', 'foodCode'])
        .doUpdateSet({ occurrences: sql`pairwise_associations_occurrences.occurrences + excluded.occurrences` }))
      .execute();
  }
}
