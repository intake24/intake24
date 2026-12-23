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
