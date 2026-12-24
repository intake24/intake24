import { isPushServiceUrl } from '@intake24/common/types';

describe('push service url', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://jmt17.google.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
    'https://web.push.apple.com/abc',
  ])('should accept %s', (url) => {
    expect(isPushServiceUrl(url)).toBe(true);
  });

  it.each([
    'https://localhost/abc',
    'https://10.0.0.1/abc',
    'https://fcm.googleapis.com.evil.test/abc',
    'https://evilgoogleapis.com/abc',
    'https://evil.test/fcm.googleapis.com',
    'https://fcm.googleapis.com@evil.test/abc',
    'https://evil.test#.googleapis.com',
    'https://fcm.googleapis.com:8443/abc',
    'http://fcm.googleapis.com/abc',
    'not a url',
  ])('should reject %s', (url) => {
    expect(isPushServiceUrl(url)).toBe(false);
  });
});
