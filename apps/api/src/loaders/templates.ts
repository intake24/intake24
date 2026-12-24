import type { Express } from 'express';

import type { AppConfig } from '@intake24/api/config/app';
import type { MailConfig } from '@intake24/common-backend';

import path from 'node:path';

import { pick } from 'lodash-es';
import nunjucks from 'nunjucks';

export type TemplatesOps = {
  app: Pick<AppConfig, 'env' | 'name' | 'icon' | 'fullName' | 'poweredBy' | 'urls'>;
  mail: Pick<MailConfig, 'replyTo'>;
  express?: Express;
};

export function configureTemplates({ app, mail, express }: TemplatesOps) {
  return nunjucks
    .configure([
      path.resolve('public'),
      path.resolve('resources/views'),
    ], {
      autoescape: true,
      express,
      noCache: app.env === 'development',
    })
    .addGlobal('app', {
      ...pick(app, [
        'name',
        'icon',
        'fullName',
        'poweredBy',
      ]),
      year: new Date().getFullYear(),
      replyTo: mail.replyTo,
    })
    .addGlobal('asset', (content: string) => new URL(content, app.urls.base).href);
}
