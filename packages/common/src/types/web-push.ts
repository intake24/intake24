import { z } from 'zod';

export type SubscriptionType = 'web-push';

// Chrome-based browsers, Firefox, Edge, Safari
const pushServices = [
  '.googleapis.com',
  '.google.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
  '.push.apple.com',
];

/**
 * The API sends requests to the endpoint, which is user input, so it must not lead anywhere but a browser push service
 */
export function isPushServiceUrl(value: string): boolean {
  if (!URL.canParse(value))
    return false;

  const { protocol, port, hostname } = new URL(value);
  return protocol === 'https:' && !port && pushServices.some(service => hostname.endsWith(service));
}

export const webPushSubscription = z.object({
  endpoint: z.string().refine(isPushServiceUrl, { message: 'Unknown push service' }),
  expirationTime: z.union([
    z.number(),
    z.null(),
  ]),
  keys: z.object({
    p256dh: z.string(),
    auth: z.string(),
  }),
});
export type Subscription = z.infer<typeof webPushSubscription>;
