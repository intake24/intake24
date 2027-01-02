import { isValidJob, jobTypes } from '@intake24/common/types';
import { pickJobParams, SurveyDataExport } from '@intake24/common/types/jobs';

describe('jobExists rule', () => {
  it('should return true for valid job', () => {
    expect(isValidJob(jobTypes[0])).toBe(true);
  });

  it('should return false for invalid job', () => {
    expect(isValidJob('InvalidJob')).toBe(false);
  });

  it('should recognise nutrient table mapping export as a valid job', () => {
    expect(isValidJob('NutrientTableMappingExport')).toBe(true);
  });

  it('should recognise nutrient table data export as a valid job', () => {
    expect(isValidJob('NutrientTableDataExport')).toBe(true);
  });

  it('should pick correct job parameters', () => {
    const params = pickJobParams(
      {
        a: 1,
        b: 2,
        c: 3,
        sourceLocaleId: 'locale1',
        localeId: 'locale2',
      },
      'LocaleCopy',
    );
    expect(params).toStrictEqual({ sourceLocaleId: 'locale1', localeId: 'locale2' });
  });
});

describe('survey data export params', () => {
  it('should resolve calendar days in the given time zone', () => {
    const params = SurveyDataExport.parse({
      surveyId: '1',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      timeZone: 'Europe/Prague',
    });

    expect(params.startDate?.toISOString()).toBe('2026-11-30T23:00:00.000Z');
    expect(params.endDate?.toISOString()).toBe('2026-12-31T22:59:59.999Z');
  });

  it('should default to UTC and accept stored survey dates and empty values', () => {
    const params = SurveyDataExport.parse({
      surveyId: '1',
      startDate: '2026-12-01T00:00:00.000Z',
      endDate: '',
    });

    expect(params.timeZone).toBe('UTC');
    expect(params.startDate?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(params.endDate).toBeUndefined();
  });
});
