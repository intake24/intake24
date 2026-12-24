import type { JobType } from '@intake24/common/types';

const silentJobs: ReadonlySet<JobType> = new Set<JobType>([
  'JobStatusNotification',
  'PackageVerification',
  'PopularitySearchUpdateCounters',
  'SurveyEventNotification',
  'SurveyFeedbackNotification',
  'SurveyHelpRequestNotification',
  'SurveySubmission',
  'UserEmailVerificationNotification',
  'UserPasswordResetNotification',
]);

export function shouldNotify(type: JobType): boolean {
  return !silentJobs.has(type);
}

const jobsHiddenFromSupport: ReadonlySet<JobType> = new Set<JobType>([
  // Would queue another status email that is likely to fail too
  'JobStatusNotification',
  // The user already sees the failure in the import screen
  'PackageVerification',
]);

export function shouldEmailSupport(type: JobType): boolean {
  return !jobsHiddenFromSupport.has(type);
}
