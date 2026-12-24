import type { IoC } from '@intake24/api/ioc';

import { configureTemplates } from '@intake24/api/loaders/templates';

import JobStatusNotification from './job-status-notification';

const { findByPk, findSurvey } = vi.hoisted(() => ({
  findByPk: vi.fn(),
  findSurvey: vi.fn(),
}));

vi.mock('@intake24/db', () => ({
  Job: { findByPk },
  Survey: { findByPk: findSurvey },
}));

const urls = {
  base: 'https://intake24.test',
  admin: '/admin',
  survey: '/survey',
  images: '/images',
  media: '/media',
  docs: '/docs',
};
const app = {
  env: 'test' as const,
  name: 'Intake24',
  fullName: 'Intake24',
  urls,
};

const user = {
  id: '1',
  email: 'user@example.com',
  emailNotifications: true,
  disabledAt: null,
};
const job = {
  id: '42',
  type: 'SurveyDataExport',
  userId: '1' as string | null,
  params: {},
  successful: true,
  message: null as string | null,
  startedAt: new Date('2026-12-23T10:02:00.000Z') as Date | null,
  completedAt: new Date('2026-12-23T10:06:12.000Z'),
  user,
};

const sendMail = vi.fn();
const adminUserService = {
  getSurveySupportEmails: vi.fn(),
  getSystemSupportEmails: vi.fn(),
};

async function send(record: object | null, params: object = { jobId: '42' }) {
  findByPk.mockResolvedValue(record);
  const logger = {
    child: () => logger,
    debug: vi.fn(),
    warn: vi.fn(),
  };
  const notification = new JobStatusNotification({
    appConfig: app,
    logger,
    adminUserService,
    mailer: { sendMail },
  } as unknown as IoC);
  await notification.run({
    id: 'db-43',
    data: {
      params,
    },
  } as any);

  return sendMail.mock.lastCall?.[0];
}

describe('job status notification', () => {
  beforeAll(() => {
    configureTemplates({ app, mail: {} });
  });

  beforeEach(() => {
    sendMail.mockReset();
    findSurvey.mockReset().mockResolvedValue(null);
    adminUserService.getSurveySupportEmails.mockResolvedValue(['survey@example.com']);
    adminUserService.getSystemSupportEmails.mockResolvedValue(['system@example.com']);
  });

  it('should email job details to the user', async () => {
    const { to, subject, html } = await send(job);

    expect(to).toEqual(['user@example.com']);
    expect(subject).toBe('Intake24: Survey data export completed');
    expect(html).toContain('23 Dec 2026, 10:02 UTC');
    expect(html).toContain('4 minutes 12 seconds');
    expect(html).toContain('href="https://intake24.test/admin/user/jobs/42"');
    expect(html).not.toContain('Failure reason');
  });

  it('should escape and shorten the failure reason', async () => {
    const { subject, html } = await send({ ...job, successful: false, message: `<img src=x> ${'word '.repeat(1000)}` });

    expect(subject).toBe('Intake24: Survey data export failed');
    expect(html).toContain('Failure reason');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).not.toContain('<img src=x>');
    expect(html.match(/word/g)!.length).toBeLessThan(250);
  });

  it('should leave out duration when the job never started', async () => {
    const { html } = await send({
      ...job,
      successful: false,
      message: 'Stalled',
      startedAt: null,
    });

    expect(html).not.toContain('Duration');
  });

  it.each([
    [
      'opted out',
      { ...user, emailNotifications: false },
    ],
    [
      'is disabled',
      {
        ...user,
        disabledAt: new Date(),
      },
    ],
    [
      'has no email',
      { ...user, email: null },
    ],
    ['no longer exists', null],
  ])('should not send when the user %s', async (_, recipient) => {
    await send({ ...job, user: recipient });

    expect(sendMail).not.toHaveBeenCalled();
  });

  it.each([
    [
      'without a user',
      { type: 'LocaleIndexBuild', userId: null, user: null },
    ],
    [
      'that is silent for its user',
      { type: 'SurveySubmission' },
    ],
  ])('should email system support about a failed job %s', async (_, overrides) => {
    const { to, html } = await send({
      ...job,
      ...overrides,
      successful: false,
      message: 'Broken',
    });

    expect(to).toEqual(['system@example.com']);
    expect(html).toContain('href="https://intake24.test/admin/jobs/42"');
    expect(html).not.toContain('you started this job');
  });

  it('should email survey support about a failed webhook', async () => {
    const survey = { id: '7', name: 'Diet study', supportEmail: '' };
    findSurvey.mockResolvedValue(survey);
    const { to, html } = await send({
      ...job,
      type: 'SurveyEventNotification',
      params: { surveyId: '7' },
      successful: false,
      message: 'Broken',
    });

    expect(adminUserService.getSurveySupportEmails).toHaveBeenCalledWith(survey, 'failure-report');
    expect(to).toEqual(['survey@example.com']);
    expect(html).toContain('Diet study');
    expect(html).toContain('href="https://intake24.test/admin/surveys/7"');
    expect(html).not.toContain('/admin/jobs/42');
  });

  it('should email system support about a failed webhook of a deleted survey', async () => {
    const { to } = await send({
      ...job,
      type: 'SurveyEventNotification',
      params: { surveyId: '7' },
      successful: false,
      message: 'Survey not found',
    });

    expect(to).toEqual(['system@example.com']);
  });

  it('should not send when nobody has system support', async () => {
    adminUserService.getSystemSupportEmails.mockResolvedValue([]);
    await send({ ...job, type: 'SurveySubmission', successful: false });

    expect(sendMail).not.toHaveBeenCalled();
  });

  it('should email system support about a failed task', async () => {
    const { to, subject, html } = await send(null, {
      task: {
        id: '3',
        name: 'Nightly cleanup',
        type: 'PurgeExpiredTokens',
        error: 'Broken',
        startedAt: '2026-12-23T02:00:00.000Z',
        completedAt: '2026-12-23T02:00:05.000Z',
      },
    });

    expect(to).toEqual(['system@example.com']);
    expect(subject).toBe('Intake24: Nightly cleanup (Purge expired tokens) failed');
    expect(html).toContain('href="https://intake24.test/admin/tasks/3"');
    expect(html).toContain('5 seconds');
  });
});
