import dataExport from './data-export.test';
import findAllWithStream from './find-all-with-stream.test';
import mfaCodeProvider from './mfa-code-provider.test';
import popularityCounters from './popularity-counters.test';
import supportEmails from './support-emails.test';

export default () => {
  describe('data export', dataExport);
  describe('find all with stream', findAllWithStream);
  describe('mfa code provider', mfaCodeProvider);
  describe('popularity counters', popularityCounters);
  describe('support emails', supportEmails);
};
