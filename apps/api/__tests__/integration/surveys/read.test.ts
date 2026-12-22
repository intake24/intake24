import type { PublicSurveyEntry } from '@intake24/common/types/http';

import { suite } from '@intake24/api-tests/integration/helpers';
import { publicSurveyEntryResponse } from '@intake24/api/http/responses';

export default () => {
  let url: string;
  let invalidUrl: string;

  let output: PublicSurveyEntry;

  beforeAll(async () => {
    url = `/api/surveys/${suite.data.system.Survey.slug}`;
    invalidUrl = `/api/surveys/invalid-survey`;

    output = publicSurveyEntryResponse(suite.data.system.Survey);
  });

  it(`should return 404 when record doesn't exist`, async () => {
    await suite.sharedTests.assertMissingRecord('get', invalidUrl, { bearer: null });
  });

  it('should return 404 when slug contains LIKE wildcards', async () => {
    const { slug } = suite.data.system.Survey;
    await suite.sharedTests.assertMissingRecord('get', `/api/surveys/${slug.slice(0, -1)}%25`, { bearer: null });
    await suite.sharedTests.assertMissingRecord('get', `/api/surveys/${slug.slice(0, -1)}_`, { bearer: null });
  });

  it('should return 200 and public survey record', async () => {
    await suite.sharedTests.assertRecord('get', url, output, { bearer: null });
  });
};
