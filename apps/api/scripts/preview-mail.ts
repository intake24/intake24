import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { inline } from '@css-inline/css-inline';
import nunjucks from 'nunjucks';

import { configureTemplates } from '../src/loaders/templates';

const base = 'https://intake24.example';
const out = resolve('storage/private/mail-preview');

configureTemplates({
  app: {
    env: 'development',
    name: 'Intake24',
    fullName: '🍴 Intake24',
    urls: {
      base,
      admin: '/admin',
      survey: '/survey',
      images: '/images',
      media: '/media',
      docs: '/docs',
    },
  },
  mail: { replyTo: 'support@example.com' },
});

const user = {
  name: 'Sam Taylor',
  email: 'sam@example.com',
  uaInfo: 'Firefox, Windows',
  expiresIn: '1 hour',
};
const job = {
  label: 'Survey data export',
  jobId: '1042',
  startedAt: '23 Dec 2026, 10:02 UTC',
  duration: '4 minutes 12 seconds',
  action: { url: `${base}/admin/user/jobs/1042`, text: 'View job' },
  profileUrl: `${base}/admin/user`,
};

const samples: [file: string, template: string, context: object][] = [
  [
    'job-success',
    'user/job-status',
    { ...job, status: 'success', audience: 'user' },
  ],
  [
    'job-failed',
    'user/job-status',
    {
      ...job,
      status: 'error',
      audience: 'user',
      error: 'Survey not found: demo-2026',
    },
  ],
  [
    'task-failed',
    'user/job-status',
    {
      ...job,
      jobId: null,
      audience: 'system-support',
      taskName: 'Nightly token cleanup',
      label: 'Purge expired tokens',
      status: 'error',
      error: 'Connection terminated unexpectedly',
      action: { url: `${base}/admin/tasks/3`, text: 'View task' },
    },
  ],
  [
    'password-reset',
    'user/password-reset',
    {
      ...user,
      action: { url: base, text: 'Reset password' },
    },
  ],
  [
    'email-verification',
    'user/email-verification',
    {
      ...user,
      action: { url: base, text: 'Verify email' },
    },
  ],
  [
    'feedback',
    'surveys/feedback',
    {
      action: { url: base, text: 'Download feedback' },
    },
  ],
  [
    'help-request',
    'surveys/help-request',
    {
      surveyName: 'Demo study',
      username: 'respondent-12',
      name: 'Sam Taylor',
      email: 'sam@example.com',
      phone: '+44 7700 900123',
      message: 'I cannot find porridge in the list.\nCould you help?',
    },
  ],
];

const logo = readFileSync(resolve('../../packages/common/src/theme/assets/logo-primary.png')).toString('base64');

mkdirSync(out, { recursive: true });

for (const [file, template, context] of samples) {
  const html = inline(nunjucks.render(`mail/${template}.njk`, context));
  writeFileSync(resolve(out, `${file}.html`), html.replaceAll(`${base}/logo-primary.png`, `data:image/png;base64,${logo}`));
}

process.stdout.write(`Previews written to ${out}\n`);
