import type { Job } from 'bullmq';

import type { IoC } from '@intake24/api/ioc';
import type { WebhookNotification } from '@intake24/common/types';

import { createHash } from 'node:crypto';

import ky, { HTTPError } from 'ky';
import { uniqBy } from 'lodash-es';

import { NotFoundError } from '@intake24/api/http/errors';
import { submissionScope, Survey, SurveySubmission } from '@intake24/db';

import NotificationJob from '../notification-job';

// Job params are visible to people who may not see the survey settings, and the URL may hold a secret
const hashUrl = (url: string) => createHash('sha256').update(url).digest('hex');

export default class SurveyEventNotification extends NotificationJob<'SurveyEventNotification'> {
  readonly name = 'SurveyEventNotification';

  private readonly scheduler;

  constructor({ appConfig, jwtService, logger, scheduler }: Pick<IoC, 'appConfig' | 'jwtService' | 'logger' | 'scheduler'>) {
    super({ appConfig, jwtService, logger });

    this.scheduler = scheduler;
  }

  public async run(job: Job) {
    this.init(job);

    this.logger.debug('Job started.');

    await this.dispatchNotifications();

    this.logger.debug('Job finished.');
  }

  private async getSubmission(submissionId: string) {
    const submission = await SurveySubmission.findByPk(submissionId, submissionScope());
    if (!submission)
      throw new NotFoundError('Submission not found');

    return submission;
  }

  private async getEventPayload() {
    switch (this.params.type) {
      case 'survey.session.submitted':
        return this.getSubmission(this.params.submissionId);
      case 'survey.session.started':
      case 'survey.session.cancelled':
      default:
        return undefined;
    }
  }

  private async dispatchNotifications() {
    const { webhookHash, ...event } = this.params;
    const { surveyId, type } = event;

    const survey = await Survey.findByPk(surveyId, {
      attributes: ['id', 'notifications', 'genUserKey'],
    });
    if (!survey)
      throw new NotFoundError('Survey not found');

    const { notifications, genUserKey } = survey;
    const webhooks = uniqBy(
      notifications.filter(
        (n): n is WebhookNotification => n.type === type && n.channel === 'webhook' && (!webhookHash || hashUrl(n.url) === webhookHash),
      ),
      'url',
    );
    if (!webhooks.length) {
      this.logger.warn(`Event '${type}' notification not set for survey ${surveyId}`);
      return;
    }

    // Separate jobs, so that retrying a failed webhook does not call the others again
    if (webhooks.length > 1) {
      await Promise.all(webhooks.map(webhook => this.scheduler.jobs.addJob({
        type: 'SurveyEventNotification',
        userId: this.userId,
        params: {
          ...event,
          webhookHash: hashUrl(webhook.url),
        },
      })));
      return;
    }

    const [webhook] = webhooks;
    const [data, headers] = await Promise.all([
      this.getEventPayload(),
      this.getSignatureHeaders(
        webhook.url,
        genUserKey
          ? { payload: event, secret: genUserKey }
          : undefined,
      ),
    ]);

    await this.callWebhook(webhook.url, { ...event, data }, headers);
  }

  private async callWebhook(url: string, json: object, headers: Record<string, string>) {
    try {
      await ky.post(url, { json, headers, timeout: 5000 });
    }
    catch (error) {
      // ky messages contain the full URL, which may hold a secret, and job errors are emailed
      const reason = error instanceof HTTPError
        ? `status ${error.response.status}`
        : (error as Error).name;

      throw new Error(`Webhook request to ${new URL(url).host} failed: ${reason}`);
    }
  }
}
