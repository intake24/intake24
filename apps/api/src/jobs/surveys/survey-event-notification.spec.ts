import type { IoC } from '@intake24/api/ioc';

import { createHash } from 'node:crypto';

import SurveyEventNotification from './survey-event-notification';

const { findByPk } = vi.hoisted(() => ({
  findByPk: vi.fn(),
}));

vi.mock('@intake24/db', () => ({
  Survey: { findByPk },
  SurveySubmission: {},
  submissionScope: vi.fn(),
}));

const event = {
  type: 'survey.session.started',
  surveyId: '7',
  userId: '1',
  sessionId: '0b575b58-455e-4d83-bf59-dab1e1eaff41',
};
const webhook = (url: string, type = event.type) => ({ type, channel: 'webhook', url });
const hash = (url: string) => createHash('sha256').update(url).digest('hex');
const addJob = vi.fn();
const calls: { url: string; authorization: string | null; body: unknown }[] = [];
const respond = vi.fn(() => new Response('ok'));
const sign = vi.fn(async (..._args: any[]) => 'token');

async function run(notifications: object[], params: object = event) {
  findByPk.mockResolvedValue({ id: '7', notifications, genUserKey: 'secret' });
  const logger = {
    child: () => logger,
    debug: vi.fn(),
    warn: vi.fn(),
  };
  const notification = new SurveyEventNotification({
    appConfig: {
      urls: { base: 'https://intake24.test' },
    },
    jwtService: { sign },
    logger,
    scheduler: {
      jobs: { addJob },
    },
  } as unknown as IoC);
  await notification.run({
    id: 'db-42',
    data: { params },
  } as any);
}

describe('survey event notification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls.length = 0;
    vi.stubGlobal('fetch', async (request: Request) => {
      calls.push({
        url: request.url,
        authorization: request.headers.get('authorization'),
        body: await request.json(),
      });
      return respond();
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('should call a single webhook directly', async () => {
    await run([
      webhook('https://a.test'),
      webhook('https://b.test', 'survey.session.cancelled'),
    ]);

    expect(calls).toEqual([
      { url: 'https://a.test/', authorization: 'Bearer token', body: event },
    ]);
    expect(addJob).not.toHaveBeenCalled();
  });

  it('should queue one job per distinct webhook', async () => {
    await run([
      webhook('https://a.test'),
      webhook('https://b.test'),
      webhook('https://a.test'),
    ]);

    expect(calls).toEqual([]);
    expect(addJob.mock.calls.map(([{ params }]) => params)).toEqual([
      {
        ...event,
        webhookHash: hash('https://a.test'),
      },
      {
        ...event,
        webhookHash: hash('https://b.test'),
      },
    ]);
  });

  it('should call only the selected webhook and keep its hash out of the event', async () => {
    await run([
      webhook('https://a.test'),
      webhook('https://b.test'),
    ], {
      ...event,
      webhookHash: hash('https://b.test'),
    });

    expect(calls).toEqual([
      { url: 'https://b.test/', authorization: 'Bearer token', body: event },
    ]);
    expect(JSON.stringify(sign.mock.calls)).not.toContain('webhookHash');
    expect(addJob).not.toHaveBeenCalled();
  });

  it('should not call a webhook that the survey no longer has', async () => {
    await run([
      webhook('https://a.test'),
    ], {
      ...event,
      webhookHash: hash('https://evil.test'),
    });

    expect(calls).toEqual([]);
    expect(addJob).not.toHaveBeenCalled();
  });

  it.each([
    [
      'status 500',
      () => new Response('', { status: 500 }),
    ],
    [
      'NetworkError',
      () => { throw new TypeError('fetch failed'); },
    ],
  ])('should name only the host when a webhook fails with %s', async (reason, response) => {
    respond.mockImplementationOnce(response);

    await expect(run([
      webhook('https://a.test/hook?token=SECRET'),
    ]))
      .rejects
      .toThrow(new Error(`Webhook request to a.test failed: ${reason}`));
    expect(calls).toHaveLength(1);
  });
});
