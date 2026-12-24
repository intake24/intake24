import type { Job } from 'bullmq';

import type { IoC } from '@intake24/api/ioc';

import nunjucks from 'nunjucks';
import { Op } from 'sequelize';

import { escapeLike } from '@intake24/common/util';
import { UserSurveyAlias } from '@intake24/db';

import BaseJob from '../job';

export default class SurveyHelpRequestNotification extends BaseJob<'SurveyHelpRequestNotification'> {
  readonly name = 'SurveyHelpRequestNotification';

  private readonly appConfig;

  private readonly adminUserService;

  private readonly mailer;

  constructor({
    appConfig,
    adminUserService,
    logger,
    mailer,
  }: Pick<IoC, 'appConfig' | 'adminUserService' | 'logger' | 'mailer'>) {
    super({ logger });

    this.appConfig = appConfig;
    this.adminUserService = adminUserService;
    this.mailer = mailer;
  }

  /**
   * Run the task
   *
   * @param {Job} job
   * @returns {Promise<void>}
   * @memberof SurveyHelpRequestNotification
   */
  public async run(job: Job): Promise<void> {
    this.init(job);

    this.logger.debug('Job started.');

    const info = await this.getSurveyUserInfo();
    if (!info)
      return;

    const { survey, alias } = info;

    const to = await this.adminUserService.getSurveySupportEmails(survey, 'help-request');
    if (!to.length) {
      this.logger.warn('No survey or global support users found.');
      return;
    }

    await this.sendEmail(survey.name, alias.username, to);

    this.logger.debug('Job finished.');
  }

  private async getSurveyUserInfo() {
    const { userId, surveySlug } = this.params;

    const alias = await UserSurveyAlias.findOne({
      where: { userId },
      include: [
        {
          association: 'survey',
          attributes: ['id', 'slug', 'name', 'supportEmail'],
          where: {
            slug: {
              [Op.iLike]: escapeLike(surveySlug),
            },
          },
        },
      ],
    });

    if (!alias?.survey) {
      this.logger.warn(`Could not find user alias for survey: ${surveySlug}, userId: ${userId}`);
      return null;
    }

    const { survey } = alias;

    return { alias, survey };
  }

  private async sendEmail(surveyName: string, username: string, to: string[]) {
    const subject = `${this.appConfig.fullName}: Help request (${surveyName})`;

    const html = nunjucks.render('mail/surveys/help-request.njk', {
      ...this.params,
      title: subject,
      surveyName,
      username,
    });
    await this.mailer.sendMail({ to, subject, html });
  }
}
