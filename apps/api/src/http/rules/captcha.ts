import type { CaptchaConfig } from '@intake24/api/config';
import type { CaptchaAction, CaptchaProvider } from '@intake24/common/security';

import { URLSearchParams } from 'node:url';

import ky from 'ky';

import { logger } from '@intake24/common-backend';

import { ValidationError } from '../errors';

export type CaptchaResponse = {
  success: boolean;

  challenge_ts: string;
  hostname: string;
  'error-codes': string[];
  score?: number;
  action?: string;
};

export type CaptchaContext = {
  action: CaptchaAction;
  remoteIp: string | undefined;
};

const verifyTimeoutMs = 10_000;
const turnstileMaxTokenLength = 2048;

const captchaProviders: Record<CaptchaProvider, { name: string; url: string }> = {
  'h-captcha': { name: 'hCaptcha', url: 'https://hcaptcha.com/siteverify' },
  're-captcha': { name: 'reCAPTCHA', url: 'https://www.google.com/recaptcha/api/siteverify' },
  turnstile: { name: 'Turnstile', url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify' },
};

async function verify(
  provider: CaptchaProvider,
  response: string,
  { hostnames, secret }: CaptchaConfig,
  { action, remoteIp }: CaptchaContext,
) {
  const isTurnstile = provider === 'turnstile';
  if (isTurnstile && response.length > turnstileMaxTokenLength)
    throw new Error(`token too long (${response.length} characters)`);

  const params = new URLSearchParams({ secret, response });
  if (isTurnstile && remoteIp)
    params.set('remoteip', remoteIp);

  const data = await ky.post(captchaProviders[provider].url, {
    body: params,
    // Turnstile returns 400 with error codes in the body, e.g. for an invalid secret
    throwHttpErrors: status => status !== 400,
    timeout: verifyTimeoutMs,
  }).json<CaptchaResponse>();

  if (data.success !== true)
    throw new Error(`rejected by provider (${data['error-codes']?.join(', ')})`);

  if (hostnames.length && !hostnames.includes(data.hostname))
    throw new Error(`hostname '${data.hostname}' is not listed in CAPTCHA_HOSTNAMES`);

  // hCaptcha and reCAPTCHA v2 do not support actions
  if (isTurnstile && data.action !== action)
    throw new Error(`expected action '${action}', received '${data.action}'`);
}

export async function captcha(
  response: string | undefined,
  options: CaptchaConfig,
  context: CaptchaContext,
): Promise<void> {
  const { provider } = options;
  if (!provider)
    return;

  const { name } = captchaProviders[provider];

  if (typeof response !== 'string' || !response)
    throw new Error(`Missing ${name} challenge response token.`);

  try {
    await verify(provider, response, options, context);
  }
  catch (err) {
    logger.child({ service: 'Captcha' }).warn(`${name}: ${err instanceof Error
      ? err.message
      : err}`, { action: context.action });
    throw new Error(`Invalid ${name} challenge.`);
  }
}

export default captcha;

export async function captchaCheck(
  token: string | undefined,
  options: CaptchaConfig,
  context: CaptchaContext,
) {
  try {
    await captcha(token, options, context);
  }
  catch (err) {
    throw new ValidationError(err instanceof Error
      ? err.message
      : 'Invalid captcha challenge.', {
      path: 'captcha',
    });
  }
}
