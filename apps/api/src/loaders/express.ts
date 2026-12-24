import type { Express } from 'express';

import type { Ops } from '@intake24/api/app';

import bodyParser from 'body-parser';
import { RedisStore } from 'connect-redis';
import cookieParser from 'cookie-parser';
import expressSession from 'express-session';
import morgan from 'morgan';
import nunjucks from 'nunjucks';

import ioc from '@intake24/api/ioc';
import { httpLogger as stream } from '@intake24/common-backend';

import { configureTemplates } from './templates';

export default (express: Express, { config }: Ops) => {
  const {
    app,
    mail,
    session: { cookie },
  } = config;

  const isDev = app.env === 'development';

  if (!app.secret)
    throw new Error('Application secret not set.');

  // Body parser
  express.use(bodyParser.json({ limit: '10mb' }));
  express.use(bodyParser.urlencoded({ extended: false, limit: '10mb' }));

  // Cookie parser
  express.use(cookieParser(app.secret));

  // Http logger
  express.use(morgan(isDev ? 'dev' : 'combined', { stream }));

  // Session store + middleware
  const client = ioc.cradle.session.init();

  express.use(
    expressSession({
      store: new RedisStore({ client, prefix: '', ttl: cookie.maxAge / 1000 }),
      name: cookie.name,
      cookie,
      saveUninitialized: false,
      secret: app.secret,
      resave: false,
    }),
  );

  // Templates
  express.engine('njk', nunjucks.render);
  express.set('view engine', 'njk');

  configureTemplates({ app, mail, express });
};
