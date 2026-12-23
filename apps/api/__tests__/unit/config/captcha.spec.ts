import { captchaConfigSchema } from '@intake24/api/config/services';

describe('captcha config', () => {
  it('should parse comma-separated hostnames', () => {
    const { hostnames } = captchaConfigSchema.parse({ provider: 'turnstile', hostnames: 'Admin.example.com, survey.example.com,' });

    expect(hostnames).toEqual(['admin.example.com', 'survey.example.com']);
  });

  it('should reject hostname with protocol', () => {
    const { error } = captchaConfigSchema.safeParse({ provider: 'turnstile', hostnames: 'admin.example.com,https://survey.example.com' });

    expect(error?.issues[0].message).toContain('https://survey.example.com');
  });

  it('should require hostnames for turnstile only', () => {
    expect(captchaConfigSchema.safeParse({ provider: 'turnstile' }).success).toBe(false);
    expect(captchaConfigSchema.safeParse({ provider: 're-captcha' }).success).toBe(true);
  });
});
