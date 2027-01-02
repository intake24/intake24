import z from 'zod';

import { validateConfig } from '@intake24/common-backend';
import { captchaProviders } from '@intake24/common/security';

export const baseEMProvider = z.object({
  lists: z.object({
    newsletter: z.string().default(''),
    support: z.string().default(''),
  }),
});
export type BaseEMProvider = z.infer<typeof baseEMProvider>;

export const oidcConfigSchema = z.object({
  issuer: z.url(),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
});
export type OidcConfig = z.infer<typeof oidcConfigSchema>;

const oidcEnvKey = /^OIDC_(\w+)_(ISSUER|CLIENT_ID|CLIENT_SECRET)$/;
const oidcEnvField = { ISSUER: 'issuer', CLIENT_ID: 'clientId', CLIENT_SECRET: 'clientSecret' } as const;

export function parseOidcConfig(env: NodeJS.ProcessEnv) {
  const config: Record<string, Partial<OidcConfig>> = {};

  for (const [key, value] of Object.entries(env)) {
    const match = key.match(oidcEnvKey);
    if (!match || !value)
      continue;

    const [, envProvider, envField] = match;
    (config[envProvider.toLowerCase()] ??= {})[oidcEnvField[envField as keyof typeof oidcEnvField]] = value;
  }

  return config;
}

export const captchaConfigSchema = z.object({
  provider: z.enum(captchaProviders).nullable().default(null),
  secret: z.string().default(''),
  hostnames: z.string().default('').transform(val =>
    val.split(',').map(hostname => hostname.trim().toLowerCase()).filter(Boolean),
  ).pipe(z.array(z.hostname({
    error: ({ input }) => `Invalid hostname '${input}' in CAPTCHA_HOSTNAMES. Expected hostname without protocol, port or path.`,
  }))),
}).superRefine(({ provider, hostnames }, ctx) => {
  if (provider === 'turnstile' && !hostnames.length) {
    ctx.addIssue({
      code: 'custom',
      message: 'Turnstile requires CAPTCHA_HOSTNAMES. See https://docs.intake24.org/config/api/services#captcha',
      path: ['hostnames'],
    });
  }
});

export const servicesConfig = z.object({
  captcha: captchaConfigSchema,
  webPush: z.object({
    subject: z.url({
      protocol: /^(?:https|mailto)$/,
      error: 'Expected a mailto: or https: URL. See https://docs.intake24.org/config/api/services#web-push',
    }),
    publicKey: z.string().nonempty().superRefine((val, ctx) => {
      if (!val) {
        ctx.addIssue({
          code: 'custom',
          message: 'See https://docs.intake24.org/config/api/services#web-push',
        });
      }
    }),
    privateKey: z.string().nonempty().superRefine((val, ctx) => {
      if (!val) {
        ctx.addIssue({
          code: 'custom',
          message: 'See https://docs.intake24.org/config/api/services#web-push',
        });
      }
    }),
  }),
  deepl: z.object({
    apiKey: z.string().default(''),
    apiHost: z.string().default('api-free.deepl.com'),
  }),
  comms: z.object({
    provider: z.enum(['email-blaster']).nullable().default(null),
    'email-blaster': baseEMProvider.extend({
      url: z.url().default('https://api.emailblaster.cloud/2.0'),
      apiKey: z.string().default(''),
    }),
  }).superRefine(
    (val, ctx) => {
      if (!val.provider)
        return;

      if (!val[val.provider].lists.newsletter || !val[val.provider].lists.support) {
        ctx.addIssue({
          code: 'custom',
          message: 'Missing mailing lists configuration',
          path: ['email-blaster', 'lists'],
        });
      }

      if (val.provider === 'email-blaster' && !val['email-blaster'].apiKey) {
        ctx.addIssue({
          code: 'custom',
          message: 'Missing Email Blaster API key',
        });
      }
    },
  ),
  oidc: z.record(z.string(), oidcConfigSchema),
});
export type ServicesConfig = z.infer<typeof servicesConfig>;
export type CaptchaConfig = ServicesConfig['captcha'];
export type DeepLConfig = ServicesConfig['deepl'];
export type WebPushConfig = ServicesConfig['webPush'];
export type CommsConfig = ServicesConfig['comms'];

const rawServicesConfig = {
  captcha: {
    provider: process.env.CAPTCHA_PROVIDER,
    secret: process.env.CAPTCHA_SECRET,
    hostnames: process.env.CAPTCHA_HOSTNAMES,
  },
  webPush: {
    subject: process.env.WEBPUSH_SUBJECT,
    publicKey: process.env.WEBPUSH_PUBLIC_KEY,
    privateKey: process.env.WEBPUSH_PRIVATE_KEY,
  },
  deepl: {
    apiKey: process.env.DEEPL_API_KEY,
    apiHost: process.env.DEEPL_API_HOST,
  },
  comms: {
    provider: process.env.COMMS_PROVIDER,
    'email-blaster': {
      url: process.env.COMMS_EMAIL_BLASTER_URL,
      apiKey: process.env.COMMS_EMAIL_BLASTER_API_KEY,
      lists: {
        newsletter: process.env.COMMS_EMAIL_BLASTER_NEWSLETTER,
        support: process.env.COMMS_EMAIL_BLASTER_SUPPORT,
      },
    },
  },
  oidc: parseOidcConfig(process.env),
};

const parsedServicesConfig = validateConfig('Services configuration', servicesConfig, rawServicesConfig);

export default parsedServicesConfig;
