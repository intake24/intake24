import type { IoC } from '@intake24/api/ioc';
import type { Prompts } from '@intake24/common/prompts';
import type { SurveyState } from '@intake24/common/surveys';
import type { JobParams } from '@intake24/common/types';
import type {
  CreateUserResponse,
  SurveyRatingRequest,
  SurveyUserInfoResponse,
} from '@intake24/common/types/http';

import { URL } from 'node:url';

import { addDays } from 'date-fns';
import { sql } from 'kysely';
import { Op } from 'sequelize';
import { z, ZodError } from 'zod';

import { ForbiddenError, NotFoundError } from '@intake24/api/http/errors';
import { clientStartOfDay, jwt } from '@intake24/api/util';
import { redirectIdentifierPlaceholder } from '@intake24/common/prompts';
import { strongPassword, usernameSchema } from '@intake24/common/security';
import { userCustomField } from '@intake24/common/types';
import { isSessionAgeValid, isSessionFixedPeriodValid, randomString } from '@intake24/common/util';
import {
  Survey,
  SurveySubmission,
  User,
  UserSurveyAlias,
  UserSurveyRating,
  UserSurveySession,
} from '@intake24/db';

export type RespondentWithPassword = {
  respondent: UserSurveyAlias;
  password: string;
};

export function resolveFollowUpUrl(template: string, identifier: string): string | null {
  const url = template === redirectIdentifierPlaceholder
    ? identifier
    : template.replaceAll(redirectIdentifierPlaceholder, () => encodeURIComponent(identifier));

  const { href, protocol } = new URL(url);
  return ['http:', 'https:'].includes(protocol)
    ? href
    : null;
}

function surveyService({
  adminSurveyService,
  adminUserService,
  kyselyDb,
  logger: globalLogger,
  scheduler,
}: Pick<IoC, 'adminSurveyService' | 'adminUserService' | 'kyselyDb' | 'logger' | 'scheduler'>) {
  const logger = globalLogger.child({ service: 'SurveyService' });

  /**
   * Generate random survey respondent
   *
   * @param {string} slug
   * @returns {Promise<RespondentWithPassword>}
   */
  const generateRespondent = async (slug: string): Promise<RespondentWithPassword> => {
    const survey = await Survey.findBySlug(slug, {
      attributes: [
        'id',
        'slug',
        'allowGenUsers',
        'genUserKey',
        'authUrlTokenCharset',
        'authUrlTokenLength',
        'userCustomFields',
        'userPersonalIdentifiers',
      ],
    });
    if (!survey)
      throw new NotFoundError();

    const { id: surveyId, allowGenUsers, genUserKey } = survey;

    if (!allowGenUsers || genUserKey)
      throw new ForbiddenError();

    const now = new Date();
    const { count } = await kyselyDb.system
      .insertInto('genUserCounters')
      .values({
        surveyId,
        count: 1,
        createdAt: now,
        updatedAt: now,
      })
      .onConflict(oc => oc
        .column('surveyId')
        .doUpdateSet({ count: sql`gen_user_counters.count + 1`, updatedAt: now }))
      .returning('count')
      .executeTakeFirstOrThrow();

    const username = `${slug}${count}`;
    const password = randomString(12);

    const respondent = await adminSurveyService.createRespondent(survey, { username, password });

    return { respondent, password };
  };

  /**
   * Generate respondent based on supplied JWT payload
   *
   * @param {string} slug
   * @param {string} token
   * @returns {Promise<CreateUserResponse>}
   */
  const createRespondentWithJWT = async (slug: string, token: string): Promise<CreateUserResponse> => {
    const survey = await Survey.findBySlug(slug, {
      attributes: [
        'id',
        'slug',
        'allowGenUsers',
        'genUserKey',
        'authUrlTokenCharset',
        'authUrlTokenLength',
        'userCustomFields',
        'userPersonalIdentifiers',
      ],
    });
    if (!survey)
      throw new NotFoundError();

    const { id: surveyId, allowGenUsers, genUserKey } = survey;

    if (!allowGenUsers || !genUserKey)
      throw new ForbiddenError(`Survey doesn't support user generation`);

    try {
      const decoded = await jwt.verify(token, genUserKey, {
        algorithms: ['HS256', 'HS512'],
      });
      const { name, password, username, redirectUrl, customFields } = z
        .object({
          username: usernameSchema,
          password: strongPassword.optional(),
          redirectUrl: z.url().optional(),
          name: z.string().min(1).max(512).nullish(),
          customFields: userCustomField.array().optional(),
        })
        .refine(data => data.username !== data.password, {
          message: 'Username and password must not be the same',
          path: ['password'],
        })
        .parse(decoded);

      const alias = await UserSurveyAlias.findOne(
        {
          include: [
            {
              association: 'user',
              attributes: ['id', 'name'],
              required: true,
              include: [
                { association: 'customFields' },
              ],
            },
          ],
          where: { surveyId, username },
        },
      );

      if (alias?.user) {
        const { userId, urlAuthToken: authToken, user } = alias;

        const payload: CreateUserResponse = {
          userId,
          username,
          authToken,
          redirectUrl,
        };

        if (survey.userPersonalIdentifiers) {
          await user.update({ name });
          payload.name = name ?? user.name;
        }

        if (survey.userCustomFields) {
          if (customFields && user.customFields)
            await adminUserService.updateUserCustomFields(userId, user.customFields, customFields);

          payload.customFields = customFields ?? user.customFields;
        }

        return payload;
      }

      const { userId, urlAuthToken: authToken } = await adminSurveyService.createRespondent(
        survey,
        {
          username,
          password,
          name,
          customFields,
        },
      );

      const payload: CreateUserResponse = {
        userId,
        username,
        authToken,
        redirectUrl,
      };
      if (survey.userPersonalIdentifiers)
        payload.name = name;

      if (survey.userCustomFields)
        payload.customFields = customFields;

      return payload;
    }
    catch (err) {
      if (err instanceof ZodError)
        throw err;

      throw new ForbiddenError(err instanceof Error
        ? err.message
        : undefined);
    }
  };

  /**
   * User information for survey
   *
   * @param {(string | Survey)} slug
   * @param {string} userId
   * @param {number} tzOffset
   * @param {number} [increment] (increment submission count, e.g. during queued submission, thus not included in stats)
   * @returns {Promise<SurveyUserInfoResponse>}
   */
  const userInfo = async (
    slug: string | Survey,
    userId: string,
    tzOffset: number,
    increment = 0,
  ): Promise<SurveyUserInfoResponse> => {
    const survey
      = typeof slug === 'string'
        ? await Survey.findBySlug(slug, {
            attributes: [
              'id',
              'feedbackSchemeId',
              'maximumTotalSubmissions',
              'maximumDailySubmissions',
              'numberOfSubmissionsForFeedback',
            ],
          })
        : slug;
    if (!survey)
      throw new NotFoundError();

    const {
      id: surveyId,
      feedbackSchemeId,
      maximumTotalSubmissions,
      maximumDailySubmissions,
      numberOfSubmissionsForFeedback,
    } = survey;

    const user = await User.findByPk(userId, {
      attributes: ['id', 'name'],
      include: [
        {
          association: 'customFields',
          attributes: ['name', 'value', 'public'],
        },
      ],
    });
    if (!user)
      throw new NotFoundError();
    const { name, customFields: userCustomFields = [] } = user;
    const userFeedbackDisabled = ['0', 'false'].includes(userCustomFields.find(field => field.name === 'it24:feedback')?.value ?? 'true');

    const customFields = userCustomFields.reduce((acc, item) => {
      acc[item.name] = item.public ? item.value : '[X]';

      return acc;
    }, {} as Record<string, string>);

    const startOfDay = clientStartOfDay(tzOffset);
    const endOfDay = addDays(startOfDay, 1);

    let [totalSubmissions, daySubmissions] = await Promise.all([
      SurveySubmission.count({
        where: { surveyId, userId },
      }),
      SurveySubmission.count({
        where: {
          surveyId,
          userId,
          submissionTime: { [Op.gte]: startOfDay, [Op.lt]: endOfDay },
        },
      }),
    ]);

    if (increment) {
      totalSubmissions = totalSubmissions + increment;
      daySubmissions = daySubmissions + increment;
    }

    return {
      userId,
      name,
      customFields,
      submissions: totalSubmissions,
      showFeedback: !!(!userFeedbackDisabled && feedbackSchemeId && totalSubmissions >= numberOfSubmissionsForFeedback),
      maximumTotalSubmissionsReached:
        maximumTotalSubmissions !== null && totalSubmissions >= maximumTotalSubmissions,
      maximumDailySubmissionsReached:
        maximumDailySubmissions !== null && daySubmissions >= maximumDailySubmissions,
    };
  };

  /**
   * Get respondent's survey session / recall state
   *
   * @param {string} slug
   * @param {string} userId
   * @returns {Promise<UserSurveySession>}
   */
  const getSession = async (slug: string, userId: string): Promise<UserSurveySession> => {
    const survey = await Survey.findBySlug(slug, {
      attributes: ['id', 'session'],
    });
    if (!survey)
      throw new NotFoundError();

    const { id: surveyId, session } = survey;

    if (!session.store)
      throw new ForbiddenError();

    const userSession = await UserSurveySession.findOne({
      where: { userId, surveyId },
    });
    if (!userSession?.sessionData.startTime) {
      await userSession?.destroy();
      throw new NotFoundError();
    }

    const startTime = new Date(userSession.sessionData.startTime);

    if (!isSessionAgeValid(session.age, startTime) || !isSessionFixedPeriodValid(session.fixed, startTime)) {
      await userSession.destroy();
      throw new NotFoundError();
    }

    return userSession;
  };

  /**
   * Start respondent's survey session
   *
   * @param {string} slug
   * @param {string} userId
   * @param {SurveyState} sessionData
   */
  const startSession = async (slug: string, userId: string, sessionData: SurveyState) => {
    const survey = await Survey.findBySlug(slug, {
      attributes: ['id', 'notifications', 'session'],
    });
    if (!survey)
      throw new NotFoundError();

    const { id: surveyId, notifications, session } = survey;
    const { uxSessionId } = sessionData;

    await UserSurveySession.destroy({
      where: { userId, surveyId },
    });

    if (session.store) {
      await UserSurveySession.create({
        id: uxSessionId,
        userId,
        surveyId,
        sessionData,
      });
    }

    if (!notifications.some(({ type }) => type === 'survey.session.started'))
      return;

    await scheduler.jobs.addJob({
      type: 'SurveyEventNotification',
      userId,
      params: {
        type: 'survey.session.started',
        sessionId: uxSessionId,
        surveyId,
        userId,
      },
    });
  };

  /**
   * Save respondent's survey session
   *
   * @param {(string | Survey)} slug
   * @param {string} userId
   * @param {SurveyState} sessionData
   */
  const saveSession = async (slug: string | Survey, userId: string, sessionData: SurveyState) => {
    const survey
      = typeof slug === 'string'
        ? await Survey.findBySlug(slug, {
            attributes: ['id', 'notifications', 'session'],
          })
        : slug;
    if (!survey)
      throw new NotFoundError();

    const { id: surveyId, session } = survey;

    if (!session.store)
      throw new ForbiddenError();

    await UserSurveySession.upsert(
      {
        id: sessionData.uxSessionId,
        userId,
        surveyId,
        sessionData,
      },
      {
        fields: ['id', 'sessionData'],
        // @ts-expect-error sequelize incorrectly handles camelCase vs snake_case
        conflictFields: ['survey_id', 'user_id'],
      },
    );
  };

  /**
   * Clear respondent's survey session
   *
   * @param {string} slug
   * @param {string} userId
   * @param {string} [clientSessionId]
   * @returns
   */
  const clearSession = async (slug: string, userId: string, clientSessionId?: string) => {
    const survey = await Survey.findBySlug(slug, {
      attributes: ['id', 'notifications'],
    });
    if (!survey)
      throw new NotFoundError();

    const session = await UserSurveySession.findOne({
      where: { userId, surveyId: survey.id },
    });

    const hasNotifications = survey.notifications.some(({ type }) => type === 'survey.session.cancelled');
    const sessionId = session?.id ?? clientSessionId;
    await session?.destroy();

    if (session?.sessionData.submissionTime || !hasNotifications || !sessionId)
      return;

    await scheduler.jobs.addJob({
      type: 'SurveyEventNotification',
      userId,
      params: {
        type: 'survey.session.cancelled',
        sessionId,
        surveyId: survey.id,
        userId,
      },
    });
  };

  /**
   * Get user's submissions
   *
   * @param {string | string[]} slug
   * @param {string} userId
   * @returns {Promise<SurveySubmission[]>}
   */
  const getSubmissions = async (slug: string | string[], userId: string): Promise<SurveySubmission[]> =>
    await SurveySubmission.findAll({
      where: { userId },
      include: [
        {
          association: 'survey',
          attributes: [],
          where: { slug },
        },
      ],
    });

  /**
   * Resolve follow-up URL, if any
   *
   * @param {Survey} survey
   * @param {string} userId
   * @returns {(Promise<string | null | Record<string, string>>)}
   */
  const getFollowUpUrl = async (survey: Survey, userId: string): Promise<string | null | Record<string, string>> => {
    const { id: surveyId, surveyScheme } = survey;
    if (!surveyScheme)
      throw new NotFoundError();

    const redirectPrompts = surveyScheme.prompts.submission.filter(
      (prompt): prompt is Prompts['redirect-prompt'] => prompt.component === 'redirect-prompt',
    );
    const size = redirectPrompts.length;
    if (!size)
      return null;

    const identifiers = redirectPrompts.map(({ identifier }) => identifier);

    const user = await User.findByPk(userId, {
      attributes: ['id'],
      include: [
        {
          association: 'aliases',
          where: { surveyId },
          required: false,
        },
        {
          association: 'customFields',
          where: { name: identifiers },
          required: false,
        },
      ],
    });
    if (!user)
      throw new NotFoundError();

    const { aliases = [], customFields = [] } = user;

    const urls = redirectPrompts.reduce<string | null | Record<string, string>>(
      (acc, { id, identifier, url }) => {
        let identifierValue: string | undefined;
        switch (identifier) {
          case 'userId':
            identifierValue = user.id;
            break;
          case 'username':
          case 'urlAuthToken':
            identifierValue = aliases.at(0)?.[identifier];
            break;
          default:
            identifierValue = customFields.find(field => field.name === identifier)?.value;
            break;
        }

        if (!identifierValue || !url)
          return acc;

        let followUpUrl: string | null;
        try {
          followUpUrl = resolveFollowUpUrl(url, identifierValue);
        }
        catch (err) {
          logger.error('Invalid follow-up URL', { err });
          followUpUrl = null;
        }

        if (size > 1 && acc && typeof acc !== 'string') {
          if (followUpUrl)
            acc[id] = followUpUrl;
          return acc;
        }

        return followUpUrl;
      },
      size === 1
        ? null
        : {},
    );

    return urls;
  };

  const followUp = async (slug: string, userId: string, tzOffset: number): Promise<SurveyUserInfoResponse> => {
    const survey = await Survey.findBySlug(slug, {
      attributes: [
        'id',
        'feedbackSchemeId',
        'maximumTotalSubmissions',
        'maximumDailySubmissions',
        'numberOfSubmissionsForFeedback',
      ],
      include: [
        {
          association: 'surveyScheme',
          attributes: ['prompts'],
          required: true,
        },
      ],
    });
    if (!survey)
      throw new NotFoundError();

    const [followUpUrl, showFeedback] = await Promise.all([
      getFollowUpUrl(survey, userId),
      userInfo(survey, userId, tzOffset),
    ]);

    return { ...showFeedback, followUpUrl };
  };

  const requestHelp = async (params: JobParams['SurveyHelpRequestNotification']) => {
    const { userId } = params;

    await scheduler.jobs.addJob({ type: 'SurveyHelpRequestNotification', userId, params });
  };

  const storeRating = async (slug: string, userId: string, payload: SurveyRatingRequest) => {
    const survey = await Survey.findBySlug(slug, {
      attributes: ['id'],
    });
    if (!survey)
      throw new NotFoundError();

    return UserSurveyRating.create({ surveyId: survey.id, userId, ...payload });
  };

  const getSearchSettings = async (slug: string) => {
    const survey = await Survey.findBySlug(slug, {
      attributes: ['searchSettings'],
      include: [
        {
          association: 'locale',
          attributes: ['code'],
        },
      ],
    });
    if (!survey?.locale)
      throw new NotFoundError();

    return {
      searchSettings: survey.searchSettings,
      localeCode: survey.locale.code,
    };
  };

  return {
    generateRespondent,
    createRespondentWithJWT,
    userInfo,
    getSession,
    startSession,
    saveSession,
    clearSession,
    getSubmissions,
    getFollowUpUrl,
    followUp,
    requestHelp,
    storeRating,
    getSearchSettings,
  };
}

export default surveyService;

export type SurveyService = ReturnType<typeof surveyService>;
