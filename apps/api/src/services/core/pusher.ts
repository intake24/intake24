import type { RequestOptions, SendResult } from 'web-push';

import type { IoC } from '@intake24/api/ioc';
import type { SubscriptionType } from '@intake24/common/types';

import * as webPush from 'web-push';

import { isPushServiceUrl } from '@intake24/common/types';
import { UserSubscription } from '@intake24/db';

export type SubscriptionInput = {
  userId: string;
  type: SubscriptionType;
};

export type PushPayload<T = any> = {
  title: string;
  body: string;
  url?: string;
  data?: T;
};

// 403 = created with another VAPID key, 404 / 410 = expired or unsubscribed.
// A browser that is still subscribed saves its subscription again on the next admin app load.
const staleStatusCodes = [403, 404, 410];

export default class Pusher {
  private readonly servicesConfig;

  private readonly logger;

  private readonly $webPush;

  constructor({ servicesConfig, logger }: Pick<IoC, 'servicesConfig' | 'logger'>) {
    this.servicesConfig = servicesConfig;
    this.logger = logger.child({ service: 'Pusher' });

    this.$webPush = webPush;
  }

  /**
   * Initialize Pusher
   *
   * @memberof Pusher
   */
  public async init(): Promise<void> {
    const { subject, publicKey, privateKey } = this.servicesConfig.webPush;
    this.$webPush.setVapidDetails(subject, publicKey, privateKey);

    this.logger.info(`Pusher has been loaded.`);
  }

  /**
   * Send push notification
   * - look up stored subscription
   * - send push notification
   * - clean non-valid subscriptions
   *
   * @param {SubscriptionInput} input
   * @param {PushPayload} payload
   * @param {RequestOptions} [options]
   * @returns {Promise<SendResult[]>}
   * @memberof Pusher
   */
  public async sendNotification(
    input: SubscriptionInput,
    payload: PushPayload,
    options?: RequestOptions,
  ): Promise<SendResult[]> {
    const subscriptions = await UserSubscription.findAll({ where: input });

    const results: SendResult[] = [];

    for (const subscription of subscriptions) {
      if (!isPushServiceUrl(subscription.subscription.endpoint)) {
        this.logger.warn(`Subscription ${subscription.id} removed: unknown push service.`);
        await subscription.destroy();
        continue;
      }

      try {
        const result = await this.$webPush.sendNotification(
          subscription.subscription,
          JSON.stringify(payload),
          { timeout: 10_000, ...options },
        );
        results.push(result);
      }
      catch (err) {
        if (err instanceof webPush.WebPushError) {
          const { statusCode, body } = err;
          if (staleStatusCodes.includes(statusCode)) {
            this.logger.info(`Subscription ${subscription.id} removed: push service returned ${statusCode}.`, { body });
            await subscription.destroy();
          }
          else {
            this.logger.error(`Subscription ${subscription.id} failed: push service returned ${statusCode}.`, { body });
          }
          continue;
        }

        if (err instanceof Error) {
          const { message, name, stack } = err;
          this.logger.error(`${name}: ${message}`, { stack });
          continue;
        }

        this.logger.error(err);
      }
    }

    return results;
  }

  /**
   * Push web notification
   *
   * @param {string} userId
   * @param {PushPayload} payload
   * @param {RequestOptions} [options]
   * @returns {Promise<SendResult[]>}
   * @memberof Pusher
   */
  public webPush(
    userId: string,
    payload: PushPayload,
    options?: RequestOptions,
  ): Promise<SendResult[]> {
    return this.sendNotification({ type: 'web-push', userId }, payload, options);
  }
}
