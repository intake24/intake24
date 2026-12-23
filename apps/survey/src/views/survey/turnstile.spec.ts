import type { TurnstileOptions } from '@intake24/ui/captcha/turnstile-api';

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

enableAutoUnmount(afterEach);

describe('turnstile widget', () => {
  const api = {
    execute: vi.fn(),
    remove: vi.fn(),
    render: vi.fn((_el: HTMLElement, _options: TurnstileOptions) => 'widget-1'),
    reset: vi.fn(),
  };
  const props = { action: 'login', sitekey: 'key' } as const;

  // Appended scripts are held back, so that tests decide when and how they load
  let scripts: HTMLScriptElement[];

  async function finishScript(event: 'error' | 'load') {
    scripts.at(-1)!.dispatchEvent(new Event(event));
    await flushPromises();
  }

  async function mountTurnstile() {
    const { default: Turnstile } = await import('@intake24/ui/captcha/turnstile.vue');
    return mount(Turnstile, { props });
  }

  async function mountCaptcha() {
    vi.stubEnv('VITE_CAPTCHA_PROVIDER', 'turnstile');
    const { default: Captcha } = await import('@intake24/ui/captcha/captcha.vue');
    return mount(Captcha, {
      props: { action: 'login' },
      global: {
        mocks: {
          $t: (key: string) => key,
        },
      },
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    // Script promise is shared at module level
    vi.resetModules();
    window.turnstile = api;
    scripts = [];
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
      scripts.push(...nodes as HTMLScriptElement[]);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('should run the challenge only on execute and emit the token', async () => {
    const wrapper = await mountTurnstile();
    expect(scripts).toHaveLength(0);

    wrapper.vm.execute();
    await finishScript('load');
    const [, options] = api.render.mock.calls[0];
    expect(options).toMatchObject({ action: 'login', execution: 'execute', sitekey: 'key' });
    expect(api.execute).toHaveBeenCalledWith('widget-1');

    options.callback('token');
    expect(wrapper.emitted('verify')).toEqual([
      ['token'],
    ]);

    await wrapper.vm.execute();
    expect(scripts).toHaveLength(1);
    expect(api.render).toHaveBeenCalledOnce();
    expect(api.execute).toHaveBeenCalledTimes(2);

    wrapper.unmount();
    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });

  it('should wait for the script when it has not loaded yet', async () => {
    delete window.turnstile;
    const wrapper = await mountCaptcha();

    wrapper.vm.executeIfCan();
    wrapper.vm.executeIfCan();
    await flushPromises();
    expect(wrapper.vm.pending).toBe(true);
    expect(wrapper.text()).not.toContain('common.captcha.failed');

    window.turnstile = api;
    await finishScript('load');
    expect(scripts).toHaveLength(1);
    expect(api.render).toHaveBeenCalledOnce();
    expect(api.execute).toHaveBeenCalledOnce();
  });

  it.each([
    ['fails to load', 'error'],
    ['loads without the api', 'load'],
  ] as const)('should show a message when the script %s and retry on next click', async (_, event) => {
    delete window.turnstile;
    const wrapper = await mountCaptcha();

    wrapper.vm.executeIfCan();
    await finishScript(event);
    expect(wrapper.vm.pending).toBe(false);
    expect(wrapper.text()).toContain('common.captcha.failed');

    wrapper.vm.executeIfCan();
    window.turnstile = api;
    await finishScript('load');
    expect(scripts).toHaveLength(2);
    expect(api.execute).toHaveBeenCalledOnce();
    expect(wrapper.text()).not.toContain('common.captcha.failed');
  });

  it('should show a message when render throws', async () => {
    api.render.mockImplementationOnce(() => {
      throw new Error('Invalid sitekey');
    });
    const wrapper = await mountCaptcha();

    wrapper.vm.executeIfCan();
    await finishScript('load');
    expect(wrapper.vm.pending).toBe(false);
    expect(wrapper.text()).toContain('common.captcha.failed');
    expect(api.execute).not.toHaveBeenCalled();
  });

  it('should do nothing when unmounted while waiting for the script', async () => {
    const wrapper = await mountTurnstile();

    wrapper.vm.execute();
    wrapper.unmount();
    await finishScript('load');
    expect(api.render).not.toHaveBeenCalled();
    expect(wrapper.emitted('error')).toBeUndefined();
  });

  it('should stop loading and show a message on failure', async () => {
    const wrapper = await mountCaptcha();

    wrapper.vm.executeIfCan();
    await finishScript('load');
    expect(api.execute).toHaveBeenCalledOnce();
    expect(wrapper.vm.pending).toBe(true);

    api.render.mock.calls[0][1]['error-callback']('600010');
    await flushPromises();
    expect(wrapper.vm.pending).toBe(false);
    expect(wrapper.text()).toContain('common.captcha.failed');

    wrapper.vm.executeIfCan();
    await flushPromises();
    expect(wrapper.text()).not.toContain('common.captcha.failed');
  });
});
