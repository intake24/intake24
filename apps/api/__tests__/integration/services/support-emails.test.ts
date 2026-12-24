import { randomUUID } from 'node:crypto';

import { suite } from '@intake24/api-tests/integration/helpers';
import ioc from '@intake24/api/ioc';
import { Permission, Role, User, UserSecurable } from '@intake24/db';

export default () => {
  const users: User[] = [];
  let role: Role;

  const createUser = async (input: object = {}) => {
    const user = await User.create({
      email: `${randomUUID()}@example.com`,
      simpleName: 'support',
      emailNotifications: true,
      ...input,
    });
    users.push(user);
    return user;
  };

  const grant = async (user: User, name: string) => {
    const permission = await Permission.findOne({
      where: { name },
      rejectOnEmpty: true,
    });
    await user.$add('permissions', permission);
  };

  beforeAll(async () => {
    role = await Role.create({
      name: randomUUID(),
      displayName: 'Support',
    });
  });

  afterAll(async () => {
    const id = users.map(user => user.id);
    await UserSecurable.destroy({
      where: { userId: id },
    });
    await User.destroy({
      where: { id },
    });
    await role.destroy();
  });

  it('should find system support by direct permission or role, once each', async () => {
    const permission = await Permission.findOne({
      where: { name: 'system-support' },
      rejectOnEmpty: true,
    });
    await role.$set('permissions', [permission]);

    const [both, viaRole, disabled, optedOut, globalOnly] = await Promise.all([
      createUser(),
      createUser(),
      createUser({
        disabledAt: new Date(),
      }),
      createUser({ emailNotifications: false }),
      createUser(),
    ]);
    await Promise.all([
      ...[both, disabled, optedOut].map(user => grant(user, 'system-support')),
      ...[both, viaRole].map(user => user.$add('roles', role)),
      grant(globalOnly, 'globalsupport'),
    ]);

    const emails = await ioc.cradle.adminUserService.getSystemSupportEmails();

    expect(emails.filter(email => email === both.email)).toHaveLength(1);
    expect(emails).toContain(viaRole.email);
    for (const { email } of [disabled, optedOut, globalOnly])
      expect(emails).not.toContain(email);
  });

  it('should fall back from survey users to survey email to global support', async () => {
    const { adminUserService } = ioc.cradle;
    const { id } = suite.data.system.Survey;
    const globalUser = await createUser();
    await grant(globalUser, 'globalsupport');

    expect(await adminUserService.getSurveySupportEmails({ id, supportEmail: '' }, 'failure-report')).toContain(globalUser.email);

    const survey = { id, supportEmail: 'survey@example.com' };
    expect(await adminUserService.getSurveySupportEmails(survey, 'failure-report')).toEqual(['survey@example.com']);

    const surveyUser = await createUser({ emailNotifications: false });
    await UserSecurable.create({
      userId: surveyUser.id,
      securableType: 'Survey',
      securableId: id,
      action: 'support',
    });

    expect(await adminUserService.getSurveySupportEmails(survey, 'failure-report')).toEqual([]);
    expect(await adminUserService.getSurveySupportEmails(survey, 'help-request')).toEqual([surveyUser.email]);
  });
};
