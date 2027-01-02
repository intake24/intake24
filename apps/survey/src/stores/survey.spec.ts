import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { surveyService } from '../services';
import { useSurvey } from './survey';

vi.mock('../services', () => ({
  foodsService: {},
  surveyService: {
    submit: vi.fn(),
  },
}));

describe('submitRecall', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('clears endTime when submission fails', async () => {
    const survey = useSurvey();
    survey.parameters = {
      slug: 'demo',
      surveyScheme: {
        settings: { recallDate: null },
      },
    } as any;
    vi.mocked(surveyService.submit).mockRejectedValueOnce(new Error('offline'));

    await expect(survey.submitRecall()).rejects.toThrow('offline');

    expect(survey.data.endTime).toBeNull();
  });
});
