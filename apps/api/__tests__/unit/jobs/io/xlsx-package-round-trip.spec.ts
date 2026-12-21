import type { PackageVersion } from '@intake24/api/jobs/io/package-handlers/package-meta';
import type { PackageHandlerContext } from '@intake24/api/jobs/io/package-handlers/types';
import type { PkgV2StandardUnit } from '@intake24/common/types/package';
import type { PkgV2Food } from '@intake24/common/types/package/foods';

import { randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

import ExcelJS from 'exceljs';
import yazl from 'yazl';

import { PackageXlsxWriter } from '@intake24/api/jobs/io/export/xlsx/package-xlsx-writer';
import { Intake24XlsxPackageHandler } from '@intake24/api/jobs/io/package-handlers/intake24-xlsx-package-handler';
import { PackageValidationFileErrors } from '@intake24/api/jobs/io/package-handlers/types';
import { XLSX_FILE_NAMES, XLSX_SHEET_NAMES } from '@intake24/api/jobs/io/xlsx-format-constants';

function food(code: string, associatedFoods: PkgV2Food['associatedFoods'] = []): PkgV2Food {
  return {
    code,
    name: `${code} name`,
    englishName: `${code} English name`,
    parentCategories: [],
    alternativeNames: {},
    nutrientTableCodes: {},
    attributes: {},
    portionSize: [],
    associatedFoods,
    brandNames: [],
  };
}

const associatedFoods: PkgV2Food['associatedFoods'] = [
  {
    orderBy: '1',
    foodCode: 'F2',
    linkAsMain: false,
    multiple: true,
    genericName: { en: 'milk', 'pt-BR': 'leite' },
    promptText: { en: 'Did you have milk?', 'pt-BR': 'Você tomou leite?' },
  },
  {
    orderBy: '2',
    foodCode: 'F2',
    linkAsMain: false,
    multiple: true,
    genericName: { en: 'more milk' },
    promptText: { en: 'Did you have more milk?' },
  },
  {
    orderBy: '3',
    categoryCode: 'CAT1',
    linkAsMain: true,
    genericName: { 'pt-BR': 'açúcar' },
    promptText: { 'pt-BR': 'Você usou açúcar?' },
  },
];

const standardUnits: Record<string, PkgV2StandardUnit[]> = {
  L1: [
    {
      code: 'cans',
      name: 'Cans',
      icon: 'can',
      estimateIn: { en: 'cans', cy: 'caniau' },
      howMany: { en: 'How many cans?', cy: 'Sawl can?' },
    },
  ],
  L2: [
    {
      code: 'slices',
      name: 'Slices',
      estimateIn: { 'pt-BR': 'fatias' },
      howMany: { 'pt-BR': 'Quantas fatias?' },
    },
  ],
};

describe('xlsx package round trip', () => {
  let testRoot: string;
  let exportDir: string;
  let uploadDir: string;

  beforeEach(async () => {
    testRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'xlsx-round-trip-test-'));
    exportDir = path.join(testRoot, 'export');
    uploadDir = path.join(testRoot, 'uploads');
    await fs.mkdir(exportDir);
    await fs.mkdir(uploadDir);
  });

  afterEach(async () => {
    await fs.rm(testRoot, { force: true, recursive: true });
  });

  async function exportPackage(version: PackageVersion = '2.1') {
    const writer = new PackageXlsxWriter(exportDir, {
      format: 'xlsx',
      locales: ['L1', 'L2'],
      options: {
        include: ['foods', 'standardUnits'],
      },
    });

    await writer.writeFood('L1', food('F1', associatedFoods));
    await writer.writeFood('L1', food('F2'));

    for (const [localeId, units] of Object.entries(standardUnits)) {
      for (const unit of units)
        await writer.writeStandardUnit(localeId, unit);
    }

    const meta = await writer.finalise();

    await fs.writeFile(path.join(exportDir, 'package.json'), JSON.stringify({ version, format: 'xlsx', ...meta }));
  }

  async function importPackage(languageCodes: ReadonlySet<string> = new Set(['en', 'cy', 'pt-BR'])) {
    const zip = new yazl.ZipFile();

    for (const fileName of await fs.readdir(exportDir))
      zip.addFile(path.join(exportDir, fileName), fileName);

    zip.end();

    const uploadedPath = path.join(testRoot, 'package.zip');
    await pipeline(zip.outputStream, createWriteStream(uploadedPath));

    const handler = new Intake24XlsxPackageHandler({
      fileId: randomBytes(16).toString('hex'),
      uploadDir,
      languageCodes,
    } as PackageHandlerContext);

    const { extractedPath } = await handler.verify(uploadedPath);
    const readJson = async (fileName: string) => JSON.parse(await fs.readFile(path.join(extractedPath, fileName), 'utf-8'));

    return {
      packageJson: await readJson('package.json'),
      foods: await readJson('foods.json') as Record<string, PkgV2Food[]>,
      standardUnits: await readJson('standard-units.json') as Record<string, PkgV2StandardUnit[]>,
    };
  }

  async function importErrors(languageCodes?: ReadonlySet<string>) {
    const error = await importPackage(languageCodes).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(PackageValidationFileErrors);
    return Object.values((error as PackageValidationFileErrors).details.fileErrors)
      .flat()
      .map(({ key, params }) => ({ key, path: params?.path }));
  }

  async function headers(fileName: string, sheetName: string) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(path.join(exportDir, fileName));
    return (workbook.getWorksheet(sheetName)!.getRow(1).values as unknown[]).filter(Boolean);
  }

  async function replaceSheet(fileName: string, sheetName: string, rows: unknown[][]) {
    const filePath = path.join(exportDir, fileName);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    workbook.removeWorksheet(workbook.getWorksheet(sheetName)!.id);
    workbook.addWorksheet(sheetName).addRows(rows);
    await workbook.xlsx.writeFile(filePath);
  }

  it('writes per-language columns', async () => {
    await exportPackage();

    expect(await headers('foods_L1.xlsx', XLSX_SHEET_NAMES.associatedFoods)).toEqual([
      'Code',
      'Associated food code',
      'Associated category code',
      'Multiple',
      'Link as main',
      'Generic name (en)',
      'Generic name (pt-BR)',
      'Prompt text (en)',
      'Prompt text (pt-BR)',
    ]);
    expect(await headers(XLSX_FILE_NAMES.standardUnits, XLSX_SHEET_NAMES.standardUnitRefs)).toEqual([
      'Locale',
      'Code',
      'Name',
      'Icon',
      'Estimate in (en)',
      'Estimate in (cy)',
      'Estimate in (pt-BR)',
      'How many (en)',
      'How many (cy)',
      'How many (pt-BR)',
    ]);
  });

  it('round-trips associated foods and standard units', async () => {
    await exportPackage();

    const imported = await importPackage();

    expect(imported.packageJson.version).toBe('2.1');
    expect(imported.foods.L1.find(item => item.code === 'F1')!.associatedFoods).toEqual(associatedFoods);
    expect(imported.standardUnits).toEqual(standardUnits);
  });

  it('rejects standard unit codes colliding after normalisation', async () => {
    await exportPackage();
    await replaceSheet(XLSX_FILE_NAMES.standardUnits, XLSX_SHEET_NAMES.standardUnitRefs, [
      [
        'Locale',
        'Code',
        'Name',
        'Icon',
        'Estimate in (en)',
        'How many (en)',
      ],
      [
        'L1',
        'Large Cans',
        'Large cans',
        '',
        'large cans',
        'How many large cans?',
      ],
      [
        'L1',
        'large_cans',
        'Large cans',
        '',
        'large cans',
        'How many large cans?',
      ],
    ]);

    expect(await importErrors()).toEqual([
      { key: 'io.verification.schemaError', path: 'L1.1' },
    ]);
  });

  it('rejects an associated food without any generic name', async () => {
    await exportPackage();
    await replaceSheet('foods_L1.xlsx', XLSX_SHEET_NAMES.associatedFoods, [
      [
        'Code',
        'Associated food code',
        'Associated category code',
        'Multiple',
        'Link as main',
        'Generic name (en)',
        'Prompt text (en)',
      ],
      [
        'F1',
        'F2',
        '',
        'No',
        'No',
        '',
        'Did you have milk?',
      ],
    ]);

    expect(await importErrors()).toEqual([
      { key: 'io.verification.xlsx.cellCannotBeEmpty', path: `${XLSX_SHEET_NAMES.associatedFoods}.row 2.F` },
    ]);
  });

  it('rejects unknown localised headers', async () => {
    await exportPackage();
    await replaceSheet('foods_L1.xlsx', XLSX_SHEET_NAMES.associatedFoods, [
      [
        'Code',
        'Associated food code',
        'Associated category code',
        'Multiple',
        'Link as main',
        'Generic name (en)',
        'Prompt text (en)',
        'Generic nme (cy)',
      ],
    ]);

    expect(await importErrors()).toEqual([
      { key: 'io.verification.xlsx.invalidHeader', path: `${XLSX_SHEET_NAMES.associatedFoods}.row 1.H` },
    ]);
  });

  it('rejects languages missing from the database', async () => {
    await exportPackage();

    const error = await importPackage(new Set(['en', 'cy'])).catch((err: unknown) => err);

    expect((error as PackageValidationFileErrors).details.fileErrors).toEqual({
      'foods.json': [
        {
          key: 'io.verification.unknownLanguage',
          params: { path: 'L1.F1.associatedFoods.0.promptText', language: 'pt-BR', count: 4 },
        },
      ],
      'standard-units.json': [
        {
          key: 'io.verification.unknownLanguage',
          params: { path: 'L2.slices.estimateIn', language: 'pt-BR', count: 2 },
        },
      ],
    });
  });

  it('imports version 2.0 associated foods and standard units', async () => {
    await exportPackage('2.0');
    await replaceSheet('foods_L1.xlsx', XLSX_SHEET_NAMES.associatedFoods, [
      [
        'Code',
        'Associated food code',
        'Associated category code',
        'Multiple',
        'Link as main',
        'Language',
        'Generic name',
        'Prompt text',
      ],
      [
        'F1',
        'F2',
        '',
        'Yes',
        'No',
        'en',
        'milk',
        'Did you have milk?',
      ],
      [
        'F1',
        'F2',
        '',
        'Yes',
        'No',
        'pt-BR',
        'leite',
        'Você tomou leite?',
      ],
      [
        'F1',
        '',
        'CAT1',
        '',
        'Yes',
        'pt-BR',
        'açúcar',
        'Você usou açúcar?',
      ],
    ]);
    await replaceSheet(XLSX_FILE_NAMES.standardUnits, XLSX_SHEET_NAMES.standardUnitRefs, [
      [
        'Locale',
        'Code',
        'Name',
        'Icon',
        'Estimate in',
        'How many',
      ],
      [
        'L1',
        'cans',
        'Cans',
        'can',
        '{"en":"cans","cy":null}',
        '{"en":"How many cans?"}',
      ],
    ]);

    const imported = await importPackage();

    expect(imported.foods.L1.find(item => item.code === 'F1')!.associatedFoods).toEqual([
      { ...associatedFoods[0], orderBy: '1' },
      { ...associatedFoods[2], orderBy: '2' },
    ]);
    expect(imported.standardUnits.L1).toEqual([
      {
        code: 'cans',
        name: 'Cans',
        icon: 'can',
        estimateIn: { en: 'cans', cy: null },
        howMany: { en: 'How many cans?' },
      },
    ]);
  });
});
