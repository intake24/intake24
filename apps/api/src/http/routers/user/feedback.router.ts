import { initServer } from '@ts-rest/express';
import { Op } from 'sequelize';

import { authenticatedUserKey } from '@intake24/api/http/rate-limit';
import ioc from '@intake24/api/ioc';
import { abortOnClose } from '@intake24/api/util';
import { contract } from '@intake24/common/contracts';
import { escapeLike } from '@intake24/common/util';
import { Survey, SurveySubmission, UserSurveyAlias } from '@intake24/db';

import { ForbiddenError, NotFoundError } from '../../errors';

export function feedback() {
  const feedbackRateLimiter = ioc.cradle.rateLimiter.bucket('feedback', {
    key: authenticatedUserKey,
    count: 'all',
    message: 'feedback',
  });

  return initServer().router(contract.user.feedback, {
    download: {
      middleware: [feedbackRateLimiter],
      handler: async ({ query, req, res }) => {
        const signal = abortOnClose(req, res);

        const { lang, survey: slug, submissions } = query;
        const { userId } = req.scope.cradle.user;

        const alias = await UserSurveyAlias.findOne({
          where: { userId },
          include: [
            {
              association: 'survey',
              where: { slug },
              attributes: ['id', 'slug'],
              include: [
                {
                  association: 'feedbackScheme',
                  attributes: ['outputs'],
                },
              ],
            },
          ],
        });
        if (!alias?.survey)
          throw new NotFoundError();
        const { survey, username } = alias;

        if (!survey.feedbackScheme?.outputs.includes('download'))
          throw new ForbiddenError();

        const { pdfStream } = await req.scope.cradle.feedbackService.getFeedbackStream({
          surveyId: survey.id,
          username,
          submissions,
          lang,
          signal,
        });
        const filename = `Intake24-MyFeedback-${new Date().toISOString().substring(0, 10)}.pdf`;

        res.set('content-disposition', `attachment; filename=${filename}`);

        return { status: 200, contentType: 'application/pdf', body: pdfStream };
      },
    },
    email: {
      middleware: [feedbackRateLimiter],
      handler: async ({ body, req }) => {
        const { email: to, lang, survey: slug, submissions } = body;
        const { userId } = req.scope.cradle.user;

        const alias = await UserSurveyAlias.findOne({
          where: { userId },
          include: [
            {
              association: 'survey',
              where: {
                slug: {
                  [Op.iLike]: escapeLike(slug),
                },
              },
              attributes: ['id', 'slug'],
              include: [
                {
                  association: 'feedbackScheme',
                  attributes: ['outputs'],
                },
              ],
            },
          ],
        });
        if (!alias?.survey)
          throw new NotFoundError();
        const { survey, username } = alias;

        if (!survey.feedbackScheme?.outputs.includes('email'))
          throw new ForbiddenError();

        await req.scope.cradle.scheduler.jobs.addJob({
          type: 'SurveyFeedbackNotification',
          userId,
          params: {
            surveyId: survey.id,
            username,
            to,
            lang,
            submissions,
          },
        });

        return { status: 200, body: undefined };
      },
    },
    submissions: async ({ query, req }) => {
      const { survey: slug, limit = 10, page } = query;
      const { userId } = req.scope.cradle.user;

      const survey = await Survey.findOne({
        attributes: ['id'],
        where: { slug },
      });
      if (!survey)
        throw new NotFoundError();

      const data = await SurveySubmission.paginate({
        query: { limit, page },
        where: { userId, surveyId: survey.id },
        topCount: true,
        include: [
          {
            association: 'meals',
            include: [
              {
                association: 'foods',
                separate: true,
              },
              {
                association: 'missingFoods',
                separate: true,
              },
            ],
          },
        ],
        order: [
          ['submissionTime', 'ASC'],
          ['meals', 'hours', 'ASC'],
          ['meals', 'minutes', 'ASC'],
        ],
      });

      return { status: 200, body: data };
    },
  });
}
