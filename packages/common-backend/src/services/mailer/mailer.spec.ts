import type { MailConfig } from './config';
import type { Logger } from '@intake24/common-backend';

import nodemailer from 'nodemailer';

import { Mailer } from './mailer';

const logger = {
  child: () => ({
    info: vi.fn(),
    error: vi.fn(),
  }),
} as unknown as Logger;

function createMailer(mailConfig: Partial<MailConfig>) {
  const mailer = new Mailer({
    environment: 'test',
    mailConfig: { from: 'test@example.com', ...mailConfig } as MailConfig,
    logger,
  });
  mailer.init();
  return mailer;
}

describe('mailer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should send with log mailer in test environment', async () => {
    await expect(createMailer({ mailer: 'log' }).sendMail({ to: 'a@example.com', subject: 'x', html: '<p>x</p>' })).resolves.toBeUndefined();
  });

  it('should keep detail rows apart and drop preview text in the plain text part', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: '1' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail } as any);

    await createMailer({ mailer: 'log' }).sendMail({
      to: 'a@example.com',
      subject: 'x',
      html: '<div class="preview">Hidden</div><table class="details"><tr><td>Study</td><td>Demo</td></tr><tr><td>Username</td><td>abc</td></tr></table>',
    });

    expect(sendMail.mock.lastCall?.[0].text).toMatch(/^Study +Demo\nUsername +abc$/);
  });

  it('should propagate transport errors', async () => {
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: () => Promise.reject(new Error('SMTP down')),
    } as any);

    await expect(createMailer({ mailer: 'log' }).sendMail({ to: 'a@example.com', subject: 'x' })).rejects.toThrow('SMTP down');
  });
});
