/* eslint-disable perfectionist/sort-imports */
import './bootstrap.js';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import config from './config.js';

async function startApp() {
  const app = express();

  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ['\'self\''],
          connectSrc: [
            '\'self\'',
            'data:',
            'https://hcaptcha.com',
            'https://*.hcaptcha.com',
            'https://www.google.com/recaptcha/',
            'https://*.google-analytics.com',
            'https://*.analytics.google.com',
            'https://*.googletagmanager.com',
            'https://*.openfoodfacts.org',
            'https://*.strich.io',
            'https://*.clarity.ms',
            'https://api.iconify.design',
            'https://api.simplesvg.com',
            'https://api.unisvg.com',
            config.api.host,
          ],
          frameSrc: [
            '\'self\'',
            'https://hcaptcha.com',
            'https://*.hcaptcha.com',
            'https://www.google.com/recaptcha/',
            'https://recaptcha.google.com/recaptcha/',
            'https://challenges.cloudflare.com',
            'https://youtube.com',
            'https://www.youtube.com',
          ],
          imgSrc: [
            '\'self\'',
            'blob:',
            'data:',
            'https://*.google-analytics.com',
            'https://*.googletagmanager.com',
            'https://*.openfoodfacts.org',
            'https://*.clarity.ms',
            config.api.host,
            config.api.cdn,
          ],
          scriptSrc: [
            '\'self\'',
            '\'wasm-unsafe-eval\'',
            'https://hcaptcha.com',
            'https://*.hcaptcha.com',
            'https://www.google.com/recaptcha/',
            'https://www.gstatic.com/recaptcha/',
            'https://challenges.cloudflare.com',
            'https://storage.googleapis.com',
            'https://*.googletagmanager.com',
            'https://www.youtube.com',
            'https://*.clarity.ms',
          ],
          styleSrc: [
            '\'self\'',
            'https://hcaptcha.com',
            'https://*.hcaptcha.com',
            '\'unsafe-inline\'', // TODO: review for Vuetify theming
          ],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
    }),
  );

  app.use(express.static(config.static, { index: false }));

  app.get('{*rest}', (req, res) => {
    const index = path.resolve(config.static, 'index.html');

    fs.access(index, fs.constants.F_OK, (err) => {
      if (err) {
        res.status(404).send();
        return;
      }

      res.sendFile(index);
    });
  });

  // Start listening
  app.listen(config.port, config.url, (err) => {
    if (err) {
      console.log(err);
      return;
    }
    console.log(`${config.name} is listening on port ${config.port}!`);
  });
}

(async () => {
  await startApp();
})();
