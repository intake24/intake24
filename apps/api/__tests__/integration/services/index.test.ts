import dataExport from './data-export.test';
import findAllWithStream from './find-all-with-stream.test';
import popularityCounters from './popularity-counters.test';

export default () => {
  describe('data export', dataExport);
  describe('find all with stream', findAllWithStream);
  describe('popularity counters', popularityCounters);
};
