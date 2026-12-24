import { initContract } from '@ts-rest/core';
import { z } from 'zod';

import { webPushSubscription } from '../types/web-push';

const contract = initContract();

export const subscription = contract.router({
  subscribe: {
    method: 'POST',
    path: '/subscriptions',
    body: z.object({
      subscription: webPushSubscription,
    }),
    responses: {
      200: contract.noBody(),
    },
    summary: 'Subscribe to push notification',
    description:
      'Subscribe user to receive web-push notifications. It expects the subscription object produced by Web API PushManager',
  },
  unsubscribe: {
    method: 'DELETE',
    path: '/subscriptions',
    body: z.object({
      endpoint: z.string(),
    }),
    responses: {
      200: contract.noBody(),
    },
    summary: 'Unsubscribe from push notification',
    description: 'Remove web-push subscription of a single browser, identified by the subscription endpoint.',
  },
  push: {
    method: 'POST',
    path: '/subscriptions/push',
    body: null,
    responses: {
      200: z.object({
        sent: z.number().int(),
      }),
    },
    summary: 'Ping push',
    description: 'Send test push notification to user. It returns the number of browsers it was sent to.',
  },
});
