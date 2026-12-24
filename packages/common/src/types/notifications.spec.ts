import { webhookNotification } from '@intake24/common/types';

describe('webhook notification', () => {
  const isValid = (url: string) => webhookNotification.safeParse({
    type: 'survey.session.started',
    channel: 'webhook',
    url,
  }).success;

  it.each(['https://example.com/hook', 'https://example.com/hook?to=a@b.c'])('should accept %s', (url) => {
    expect(isValid(url)).toBe(true);
  });

  it.each([
    'https://user:pass@example.com/hook',
    'https://user@example.com/hook',
    'https://:pass@example.com/hook',
    'not a url',
    '',
  ])('should reject "%s"', (url) => {
    expect(isValid(url)).toBe(false);
  });
});
