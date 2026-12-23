import type { TurnstileOptions } from '@intake24/ui/captcha/turnstile-api';

import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import Captcha from '@intake24/ui/captcha/captcha.vue';
import Turnstile from '@intake24/ui/captcha/turnstile.vue';

enableAutoUnmount(afterEach);

describe('turnstile widget', () => {
  const api = {
    execute: vi.fn(),
    remove: vi.fn(),
    render: vi.fn((_el: HTMLElement, _options: TurnstileOptions) => 'widget-1'),
    reset: vi.fn(),
  };
  const props = { action: 'login', sitekey: 'key' } as const;

  beforeEach(() => {
    vi.clearAllMocks();
    window.turnstile = api;
  });

  it('should run the challenge only on execute and emit the token', () => {
    const wrapper = mount(Turnstile, { props });
    const [, options] = api.render.mock.calls[0];
    expect(options).toMatchObject({ action: 'login', execution: 'execute', sitekey: 'key' });
    expect(api.execute).not.toHaveBeenCalled();

    wrapper.vm.execute();
    expect(api.execute).toHaveBeenCalledWith('widget-1');

    options.callback('token');
    expect(wrapper.emitted('verify')).toEqual([
      ['token'],
    ]);

    wrapper.unmount();
    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });

  it('should wait for the script when it has not loaded yet', () => {
    delete window.turnstile;
    const script = document.createElement('script');
    script.type = 'text/plain';
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    document.head.append(script);

    const wrapper = mount(Turnstile, { props });
    expect(api.render).not.toHaveBeenCalled();

    wrapper.vm.execute();
    expect(wrapper.emitted('error')).toHaveLength(1);

    window.turnstile = api;
    script.dispatchEvent(new Event('load'));
    expect(api.render).toHaveBeenCalledOnce();
  });

  it('should stop loading and show a message on failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('VITE_CAPTCHA_PROVIDER', 'turnstile');
    const wrapper = mount(Captcha, {
      props: { action: 'login' },
      global: {
        mocks: {
          $t: (key: string) => key,
        },
      },
    });

    wrapper.vm.executeIfCan();
    wrapper.vm.executeIfCan();
    expect(api.execute).toHaveBeenCalledOnce();
    expect(wrapper.vm.pending).toBe(true);

    api.render.mock.calls[0][1]['error-callback']('600010');
    await nextTick();
    expect(wrapper.vm.pending).toBe(false);
    expect(wrapper.text()).toContain('common.captcha.failed');

    wrapper.vm.executeIfCan();
    await nextTick();
    expect(wrapper.text()).not.toContain('common.captcha.failed');
    vi.unstubAllEnvs();
  });
});
