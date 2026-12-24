import type { ReadStream } from 'node:fs';
import type { SendMailOptions, Transporter } from 'nodemailer';

import type { MailConfig } from './config';
import type { Logger } from '@intake24/common-backend';
import type { Environment } from '@intake24/common/types';

import { inline } from '@css-inline/css-inline';
import { convert } from 'html-to-text';
import nodemailer from 'nodemailer';

export type MailerOps = {
  environment: Environment;
  mailConfig: MailConfig;
  logger: Logger;
};

export class Mailer {
  private readonly environment;

  private readonly mailConfig;

  private readonly logger;

  private transporter!: Transporter;

  constructor({ environment, mailConfig, logger }: MailerOps) {
    this.environment = environment;
    this.mailConfig = mailConfig;
    this.logger = logger.child({ service: 'Mailer' });
  }

  init(): void {
    const { mailer } = this.mailConfig;
    let options = {};

    const isDev = this.environment === 'development';
    const isTest = this.environment === 'test';

    switch (mailer) {
      case 'smtp':
        options = { ...this.mailConfig.mailers[mailer], pool: true, logger: isDev };
        break;
      case 'log':
      default:
        options = isTest
          ? { jsonTransport: true }
          : { streamTransport: true };
        break;
    }

    this.transporter = nodemailer.createTransport(options);
  }

  async sendMail(options: SendMailOptions): Promise<void> {
    const { from, replyTo } = this.mailConfig;
    const defaults: SendMailOptions = {
      from,
      replyTo,
      headers: { 'X-Auto-Response-Suppress': 'All' },
    };

    let { html } = options;
    let text: string | undefined;

    if (html && typeof html === 'string') {
      html = inline(html) as string;
      text = convert(html, {
        selectors: [
          { selector: '.header', format: 'skip' },
          { selector: '.preview', format: 'skip' },
          { selector: 'img', format: 'skip' },
          { selector: 'table.details', format: 'dataTable' },
        ],
      });
    }

    const info = await this.transporter.sendMail({
      ...defaults,
      ...options,
      html,
      text,
    });

    this.logger.info(info.messageId);

    // TODO: pipe it to winston logger
    if (this.mailConfig.mailer === 'log' && this.environment !== 'test')
      (info.message as ReadStream).pipe(process.stdout);
  }
}
