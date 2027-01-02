import { suite } from '@intake24/api-tests/integration/helpers';
import ioc from '@intake24/api/ioc';
import { MFADevice } from '@intake24/db';

export default () => {
  let deviceId: string;

  afterAll(async () => {
    await MFADevice.destroy({
      where: { id: deviceId },
    });
  });

  it('should accept a recovery code only once under concurrent verification', async () => {
    const { codeProvider } = ioc.cradle;
    const { codes, hashes } = await codeProvider.generateCodes();
    const device = await codeProvider.registrationVerification({
      userId: suite.data.system.user.id,
      name: 'recovery codes',
      secret: JSON.stringify(hashes),
    });
    deviceId = device.id;

    const ops = {
      deviceId,
      secret: JSON.stringify(hashes),
      token: codes[0],
    };
    const results = await Promise.allSettled([
      codeProvider.authenticationVerification(ops),
      codeProvider.authenticationVerification(ops),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  });
};
