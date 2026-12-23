import type { CaptchaConfig } from '@intake24/api/config';

import { captcha } from '@intake24/api/http/rules';
import { logger } from '@intake24/common-backend';

const context = { action: 'login', remoteIp: '203.0.113.1' } as const;

describe('captcha middleware', () => {
  it('should pass when re-captcha disabled', async () => {
    const config: CaptchaConfig = {
      provider: null,
      hostnames: [],
      secret: 'aSuperSecret',
    };

    const result = await captcha('ReCaptchaChallengeToken', config, context);
    expect(result).toBeUndefined();
  });

  it('should fail when token is not string', async () => {
    const config: CaptchaConfig = {
      provider: 're-captcha',
      hostnames: [],
      secret: '6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe',
    };

    expect.assertions(1);

    try {
      await captcha(undefined, config, context);
    }
    catch (err) {
      expect(err).toBeInstanceOf(Error);
    }
  });

  it('should fail when token is missing', async () => {
    const config: CaptchaConfig = {
      provider: 're-captcha',
      hostnames: [],
      secret: '6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe',
    };

    expect.assertions(1);

    try {
      await captcha('', config, context);
    }
    catch (err) {
      expect(err).toBeInstanceOf(Error);
    }
  });

  it('should fail when secret is invalid', async () => {
    const config: CaptchaConfig = {
      provider: 're-captcha',
      hostnames: [],
      secret: 'invalidSecret',
    };

    expect.assertions(1);

    try {
      await captcha('CaptchaChallengeToken', config, context);
    }
    catch (err) {
      expect(err).toBeInstanceOf(Error);
    }
  });

  it('should pass token challenge', async () => {
    const config: CaptchaConfig = {
      provider: 're-captcha',
      hostnames: [],
      secret: '6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe',
    };

    const result = await captcha('CaptchaChallengeToken', config, context);
    expect(result).toBeUndefined();
  });

  describe('siteverify response', () => {
    const turnstile: CaptchaConfig = {
      provider: 'turnstile',
      hostnames: ['survey.example.com'],
      secret: 'aSuperSecret',
    };
    const valid = { success: true, hostname: 'survey.example.com', action: 'login' };

    let body: string;
    const mockResponse = (data: object, status = 200) => vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      body = await (input as Request).clone().text();
      return Response.json(data, { status });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should accept turnstile token with matching hostname and action', async () => {
      const fetch = mockResponse(valid);

      await captcha('token', turnstile, context);

      const request = fetch.mock.calls[0][0] as Request;
      expect(request.method).toBe('POST');
      expect(request.url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
      expect(request.headers.get('content-type')).toContain('application/x-www-form-urlencoded');
      expect(Object.fromEntries(new URLSearchParams(body))).toEqual({
        secret: 'aSuperSecret',
        response: 'token',
        remoteip: '203.0.113.1',
      });
    });

    it.each([
      [
        'different hostname',
        { ...valid, hostname: 'evil.example.com' },
      ],
      [
        'different action',
        { ...valid, action: 'sign-up' },
      ],
    ])('should reject turnstile token with %s', async (_, data) => {
      mockResponse(data);

      await expect(captcha('token', turnstile, context)).rejects.toThrow('Invalid Turnstile challenge.');
    });

    it('should log the rejection reason without secret or token', async () => {
      const warn = vi.fn();
      vi.spyOn(logger, 'child').mockReturnValue({ warn } as any);
      mockResponse({
        success: false,
        'error-codes': ['invalid-input-secret'],
      }, 400);

      await expect(captcha('userToken', turnstile, context)).rejects.toThrow('Invalid Turnstile challenge.');

      expect(warn).toHaveBeenCalledOnce();
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).toContain('invalid-input-secret');
      expect(logged).not.toContain('userToken');
      expect(logged).not.toContain(turnstile.secret);
    });

    it('should check hostname of other providers only when configured', async () => {
      const reCaptcha: CaptchaConfig = { ...turnstile, provider: 're-captcha' };
      mockResponse({ success: true, hostname: 'other.example.com' });

      await captcha('token', { ...reCaptcha, hostnames: [] }, context);
      expect(body).not.toContain('remoteip');

      await expect(captcha('token', reCaptcha, context)).rejects.toThrow('Invalid');
    });
  });
});
