export const captchaProviders = ['h-captcha', 're-captcha', 'turnstile'] as const;

export type CaptchaProvider = (typeof captchaProviders)[number];

export type CaptchaAction = 'generate-user' | 'login' | 'password-reset' | 'sign-up';

export function isCaptchaProvider(provider: any): provider is CaptchaProvider {
  return captchaProviders.includes(provider);
}

export function resolveCaptchaScript(provider?: string) {
  if (!provider)
    return '';

  if (!isCaptchaProvider(provider))
    throw new Error('Invalid Captcha provider');

  switch (provider) {
    case 'h-captcha':
      return `<script type="text/javascript" src="https://js.hcaptcha.com/1/api.js" async defer></script>`;
    case 're-captcha':
      return `<script type="text/javascript" src="https://www.google.com/recaptcha/api.js?onload=vueRecaptchaApiLoaded&render=explicit" async defer></script>`;
    case 'turnstile':
      return `<script type="text/javascript" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>`;
  }
}
