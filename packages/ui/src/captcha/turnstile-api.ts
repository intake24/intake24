import type { CaptchaAction } from '@intake24/common/security';

export type TurnstileOptions = {
  action: CaptchaAction;
  appearance: 'always' | 'execute' | 'interaction-only';
  callback: (token: string) => void;
  'error-callback': (code: string) => boolean;
  execution: 'execute' | 'render';
  'expired-callback': () => void;
  'refresh-expired': 'auto' | 'manual' | 'never';
  'refresh-timeout': 'auto' | 'manual' | 'never';
  retry: 'auto' | 'never';
  sitekey: string;
  'timeout-callback': () => void;
  'unsupported-callback': () => void;
};

export type TurnstileApi = {
  execute: (widgetId: string) => void;
  remove: (widgetId: string) => void;
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  reset: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let api: Promise<TurnstileApi> | undefined;

export function loadTurnstile() {
  api ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');

    const fail = () => {
      script.remove();
      api = undefined;
      reject(new Error('Failed to load Turnstile script'));
    };

    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    // Ad blockers can replace the script with an empty file, which still fires 'load'
    script.onload = () => {
      if (window.turnstile)
        resolve(window.turnstile);
      else
        fail();
    };
    script.onerror = fail;
    document.head.append(script);
  });

  return api;
}
