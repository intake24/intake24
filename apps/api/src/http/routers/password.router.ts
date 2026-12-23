import { initServer } from '@ts-rest/express';
import ms from 'ms';
import { Op } from 'sequelize';

import { ValidationError } from '@intake24/api/http/errors';
import { emailAccountKey, ipKey } from '@intake24/api/http/rate-limit';
import ioc from '@intake24/api/ioc';
import { contract } from '@intake24/common/contracts';
import { UserPasswordReset } from '@intake24/db';

import { captchaCheck } from '../rules';

export function password() {
  return initServer().router(contract.public.password, {
    request: {
      middleware: [
        ioc.cradle.rateLimiter.bucket('passwordResetAccount', {
          key: req => emailAccountKey(req.body?.email),
          count: 'successes',
          message: 'password',
        }),
        ioc.cradle.rateLimiter.bucket('passwordResetIp', {
          key: req => ipKey(req),
          count: 'all',
          message: 'password',
        }),
      ],
      handler: async ({ req }) => {
        const {
          body: { email, captcha },
          headers: { 'user-agent': userAgent },
        } = req;
        await captchaCheck(captcha, ioc.cradle.servicesConfig.captcha, {
          action: 'password-reset',
          remoteIp: req.ip,
        });

        await req.scope.cradle.scheduler.jobs.addJob({
          type: 'UserPasswordResetNotification',
          params: { email, userAgent },
        });

        return { status: 200, body: undefined };
      },
    },
    reset: async ({ body, req }) => {
      const { email, password, token } = body;

      const expiredAt = new Date(
        Date.now() - ms(req.scope.cradle.securityConfig.passwords.expiresIn),
      );

      const passwordReset = await UserPasswordReset.findOne({
        attributes: ['id', 'userId'],
        where: {
          token,
          createdAt: { [Op.gt]: expiredAt },
        },
        include: [
          {
            association: 'user',
            where: { email },
          },
        ],
      });

      const invalidLink = () => new ValidationError(
        `It looks like this link is invalid / expired. Please check your email or request another link.`,
        { path: 'token' },
      );

      if (!passwordReset)
        throw invalidLink();

      const { id, userId } = passwordReset;

      await req.scope.cradle.db.system.transaction(async (transaction) => {
        if (!(await UserPasswordReset.destroy({
          where: { id },
          transaction,
        }))) {
          throw invalidLink();
        }

        await UserPasswordReset.destroy({
          where: { userId },
          transaction,
        });
        await req.scope.cradle.adminUserService.updatePassword(userId, password, transaction);
      });

      return { status: 200, body: undefined };
    },
  });
}
