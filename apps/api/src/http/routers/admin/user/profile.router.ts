import { initServer } from '@ts-rest/express';

import { NotFoundError } from '@intake24/api/http/errors';
import { authenticatedUserKey } from '@intake24/api/http/rate-limit';
import ioc from '@intake24/api/ioc';
import { toSimpleName } from '@intake24/api/util';
import { contract } from '@intake24/common/contracts';
import { User } from '@intake24/db';

export function profile() {
  const verifyRateLimiter = ioc.cradle.rateLimiter.bucket('verify', {
    key: authenticatedUserKey,
    count: 'successes',
    message: 'verify',
  });

  return initServer().router(contract.admin.user.profile, {
    profile: async ({ req }) => {
      const {
        aclService,
        user: { userId },
      } = req.scope.cradle;

      const user = await User.findByPk(userId, {
        attributes: [
          'id',
          'name',
          'email',
          'phone',
          'multiFactorAuthentication',
          'emailNotifications',
        ],
        include: [
          {
            association: 'identities',
            attributes: ['id', 'issuer', 'subject', 'createdAt'],
          },
        ],
      });
      if (!user)
        throw new NotFoundError();

      const { id, name, email, phone, multiFactorAuthentication: mfa, emailNotifications, identities = [] } = user;
      const [permissions, roles] = await Promise.all([
        aclService.getPermissions(),
        aclService.getRoles(),
      ]);

      return {
        status: 200,
        body: {
          profile: {
            id,
            name,
            email: email as string,
            phone,
            mfa,
            emailNotifications,
            identities,
          },
          aal: !!req.aal,
          permissions,
          roles,
        },
      };
    },
    update: async ({ body: { name, phone, emailNotifications }, req }) => {
      const { user: { userId } } = req.scope.cradle;

      const user = await User.findByPk(userId, {
        attributes: [
          'id',
          'name',
          'phone',
          'emailNotifications',
        ],
      });
      if (!user)
        throw new NotFoundError();

      await user.update({
        name,
        simpleName: name === undefined
          ? undefined
          : toSimpleName(name),
        phone,
        emailNotifications,
      });

      return { status: 200, body: undefined };
    },
    verify: {
      middleware: [verifyRateLimiter],
      handler: async ({ req, headers: { 'user-agent': userAgent } }) => {
        const { userId } = req.scope.cradle.user;

        const user = await User.findByPk(userId, {
          attributes: ['id', 'email', 'verifiedAt'],
        });

        if (!user?.email || user.isVerified())
          return { status: 200, body: undefined };

        await req.scope.cradle.scheduler.jobs.addJob({
          type: 'UserEmailVerificationNotification',
          params: { email: user.email, userAgent },
        });

        return { status: 200, body: undefined };
      },
    },
  });
}
