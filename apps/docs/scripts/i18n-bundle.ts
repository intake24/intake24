import { createWriteStream, globSync } from 'node:fs';
import { resolve } from 'node:path';
import { finished } from 'node:stream/promises';

import { ZipFile } from 'yazl';

async function main() {
  const sourceDir = resolve(import.meta.dirname, '../../../packages/i18n/src');
  const files = globSync('*/en/*.json', { cwd: sourceDir });

  if (!files.length)
    throw new Error(`No English translation files found in ${sourceDir}`);

  const zipfile = new ZipFile();
  for (const file of files)
    zipfile.addFile(resolve(sourceDir, file), file.replaceAll('\\', '/'));

  zipfile.end();
  await finished(zipfile.outputStream.pipe(createWriteStream(resolve('public', 'i18n-en.zip'))));
}

main().catch((err) => {
  console.error(err);

  process.exitCode = process.exitCode ?? 1;
  process.exit();
});
