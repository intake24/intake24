import { shouldNotify } from './job-notifications';

describe('job notifications', () => {
  it.each([
    'JobStatusNotification',
    'PackageVerification',
    'PopularitySearchUpdateCounters',
    'SurveyEventNotification',
    'SurveyFeedbackNotification',
    'SurveyHelpRequestNotification',
    'SurveySubmission',
    'UserEmailVerificationNotification',
    'UserPasswordResetNotification',
  ] as const)('should stay silent for %s', (type) => {
    expect(shouldNotify(type)).toBe(false);
  });

  it('should notify about jobs started by a user', () => {
    expect(shouldNotify('SurveyDataExport')).toBe(true);
  });
});
