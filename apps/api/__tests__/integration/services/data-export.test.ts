import type { ExportRow } from '@intake24/api/services/admin/data-export/data-export-fields';

import { randomUUID } from 'node:crypto';

import { mocker, suite } from '@intake24/api-tests/integration/helpers';
import ioc from '@intake24/api/ioc';
import { SurveySubmission, SurveySubmissionMeal, SurveySubmissionMissingFood } from '@intake24/db';

export default () => {
  const submissionIds: string[] = [];

  beforeAll(async () => {
    const { id: surveyId } = suite.data.system.Survey;
    const { id: userId } = suite.data.system.user;

    for (const [offsetDays, mealCount] of [
      [0, 3],
      [1, 2],
    ]) {
      const submission = await SurveySubmission.create({
        ...mocker.system.submission(surveyId, userId),
        submissionTime: new Date(Date.UTC(2000, 0, 1 + offsetDays)),
      });
      submissionIds.push(submission.id);

      for (let hours = 0; hours < mealCount; hours++) {
        const meal = await SurveySubmissionMeal.create({
          id: randomUUID(),
          surveySubmissionId: submission.id,
          hours,
          minutes: 0,
          name: `Meal ${hours}`,
          duration: null,
          customData: {},
        });

        await SurveySubmissionMissingFood.create({
          id: randomUUID(),
          mealId: meal.id,
          index: 0,
          name: 'missing',
          brand: null,
          description: null,
          portionSize: null,
          leftovers: null,
          barcode: null,
        });
      }
    }
  });

  afterAll(async () => {
    await SurveySubmission.destroy({
      where: { id: submissionIds },
    });
  });

  const mealIndexes = async (meals: { batchSize: number }) => {
    const { dataExportService } = ioc.cradle;
    const options = dataExportService.getSubmissionOptions({
      surveyId: suite.data.system.Survey.id,
      id: submissionIds,
      startDate: undefined,
      endDate: undefined,
      timeZone: 'UTC',
    });
    options.meals = {
      ...options.meals,
      ...meals,
    };

    const rows: ExportRow[] = await dataExportService.getSubmissionsWithStream(options).toArray();
    return rows.map(({ custom }) => custom.mealIndex);
  };

  it('should restart meal index for submission starting at batch boundary', async () => {
    expect(await mealIndexes({ batchSize: 3 })).toEqual([0, 1, 2, 0, 1]);
  });
};
