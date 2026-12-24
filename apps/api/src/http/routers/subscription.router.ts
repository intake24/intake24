import { initServer } from '@ts-rest/express';

import { contract } from '@intake24/common/contracts';
import { UserSubscription } from '@intake24/db';

export function subscription() {
  return initServer().router(contract.subscription, {
    subscribe: async ({ body, req }) => {
      const { userId } = req.scope.cradle.user;
      const { subscription } = body;

      const type = 'web-push';

      // The endpoint identifies the browser, which may have been used by another user before
      await req.scope.cradle.db.system.transaction(async (transaction) => {
        // Tabs opened together save the same endpoint at once, and each would add its own row
        await req.scope.cradle.db.system.query('SELECT pg_advisory_xact_lock(hashtext(:endpoint))', {
          replacements: { endpoint: subscription.endpoint },
          transaction,
        });
        await UserSubscription.destroy({
          where: { type, 'subscription.endpoint': subscription.endpoint },
          transaction,
        });
        await UserSubscription.create({ userId, type, subscription }, { transaction });
      });

      return { status: 200, body: undefined };
    },
    unsubscribe: async ({ body: { endpoint }, req }) => {
      const { userId } = req.scope.cradle.user;

      await UserSubscription.destroy({
        where: { userId, type: 'web-push', 'subscription.endpoint': endpoint },
      });

      return { status: 204, body: undefined };
    },
    push: async ({ req }) => {
      const { userId } = req.scope.cradle.user;

      const { length: sent } = await req.scope.cradle.pusher.webPush(userId, {
        title: '🚀 Push notification!',
        body: `We'll keep you updated whenever your tasks are finished.`,
      });

      return {
        status: 200,
        body: { sent },
      };
    },
  });
}
