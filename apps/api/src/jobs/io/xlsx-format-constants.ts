export const XLSX_FILE_NAMES = {
  locales: 'locales.xlsx',
  portionSize: 'portion-size.xlsx',
  standardUnits: 'standard-units.xlsx',
  synonymSets: 'synonym-sets.xlsx',
} as const;

// Boolean attributes are three-state (true/false/undefined). Write them as 'Yes'/'No' text
// rather than native booleans: spreadsheet applications rewrite boolean cells as `=TRUE()`/
// `=FALSE()` formulas, and ExcelJS drops the cached result of a `=FALSE()` formula, which made
// `false` indistinguishable from an empty cell on re-import. The reader accepts yes/no/y/n/
// true/false, so a blank cell still round-trips as undefined.
export function xlsxBoolean(value: boolean | undefined | null): 'Yes' | 'No' | '' {
  if (value === undefined || value === null)
    return '';

  return value ? 'Yes' : 'No';
}

export const XLSX_SHEET_NAMES = {
  altNames: 'Alt. names',
  asServedImages: 'As served images',
  asServedSets: 'As served sets',
  associatedFoods: 'Associated foods',
  attributes: 'Attributes',
  brands: 'Brands',
  categoriesMasterList: 'Categories master list',
  categoryStructure: 'Category structure',
  drinkwareScales: 'Drinkware scales',
  drinkwareSets: 'Drinkware sets',
  foodsMasterList: 'Foods master list',
  guideImageObjects: 'Guide image objects',
  guideImages: 'Guide images',
  imageMapObjects: 'Image map objects',
  imageMaps: 'Image maps',
  locales: 'Locales',
  nutrientMapping: 'Nutrient mapping',
  parentFoodPortion: 'Parent food portion',
  portionSize: 'Portion size',
  standardUnits: 'Standard units',
  standardUnitRefs: 'Standard unit refs',
  synonymSets: 'Synonym sets',
  tags: 'Tags',
} as const;

export const XLSX_COLUMN_NAMES = {
  altNames: {
    alternativeName: 'Alternative Name',
    code: 'Code',
    language: 'Language',
  },
  associatedFoods: {
    code: 'Code',
    associatedFoodCode: 'Associated food code',
    associatedCategoryCode: 'Associated category code',
    multiple: 'Multiple',
    linkAsMain: 'Link as main',
  },
  associatedFoodsLocalised: {
    genericName: 'Generic name',
    promptText: 'Prompt text',
  },
  attributes: {
    readyMealOption: 'Ready Meal Option',
    reasonableAmount: 'Reasonable Amount',
    sameAsBeforeOption: 'Same As Before Option',
    useInRecipes: 'Use In Recipes',
  },
  categoriesMasterList: {
    code: 'Code',
    englishName: 'English name',
    hidden: 'Hidden',
    name: 'Name',
    parentCategories: 'Parent categories',
  },
  categoryStructure: {
    code: 'Code',
    englishName: 'English name',
    hidden: 'Hidden',
    localName: 'Local name',
  },
  common: {
    code: 'Code',
    description: 'Description',
    id: 'ID',
    labelJson: 'Label JSON',
  },
  foodsMasterList: {
    action: 'Action',
    code: 'Code',
    englishName: 'English Name',
    name: 'Name',
    parentCategories: 'Parent Categories',
    thumbnailPath: 'Thumbnail Path',
  },
  brands: {
    brandName: 'Brand Name',
    code: 'Code',
  },
  locales: {
    adminLanguage: 'Admin Language',
    englishName: 'English Name',
    flagCode: 'Flag Code',
    foodIndexLanguageBackendId: 'Food Index Language Backend ID',
    id: 'ID',
    localName: 'Local Name',
    respondentLanguage: 'Respondent Language',
    textDirection: 'Text Direction',
  },
  nutrientMapping: {
    code: 'Code',
    nutrientRecordId: 'Nutrient Record Id',
    nutrientTableId: 'Nutrient Table Id',
  },
  parentFoodPortion: {
    category: 'Category',
    conversionFactor: 'Conversion factor',
    displayOrder: 'Display order',
    label: 'Label',
    language: 'Language',
    methodType: 'Method type',
    parentPortion: 'Parent portion',
    portionSizeOption: 'Portion size option',
    shortLabel: 'Short label',
  },
  portionSize: {
    asServed: 'As served',
    asServedConversionFactor: 'Conversion factor',
    asServedDescription: 'Description',
    asServedDisplayOrder: 'Display order',
    asServedLeftoversImageSetId: 'Leftovers image set ID',
    asServedMultipleOption: 'Multiple option',
    asServedPathways: 'Pathways',
    asServedServingImageSetId: 'Serving image set ID',
    asServedShowLabels: 'Show labels',
    auto: 'Auto',
    autoConversionFactor: 'Conversion factor',
    autoDescription: 'Description',
    autoDisplayOrder: 'Display order',
    autoMode: 'Mode',
    autoPathways: 'Pathways',
    autoValue: 'Value',
    categoryCode: 'Category code',
    categoryName: 'Category name',
    cereals: 'Cereals',
    cerealConversionFactor: 'Conversion factor',
    cerealDescription: 'Description',
    cerealDisplayOrder: 'Display order',
    cerealPathways: 'Pathways',
    cerealShowLabels: 'Show labels',
    cerealType: 'Cereal type',
    colorGroup: 'Color group',
    dontKnowDisplayOrder: 'Display order',
    dontKnowOption: '"Don\'t know" option',
    drinkScale: 'Drink scale',
    drinkScaleConversionFactor: 'Conversion factor',
    drinkScaleDescription: 'Description',
    drinkScaleDisplayOrder: 'Display order',
    drinkScaleDrinkwareSetId: 'Drinkware set ID',
    drinkScaleInitialFillLevel: 'Initial fill level',
    drinkScaleMultipleOption: 'Multiple option',
    drinkScalePathways: 'Pathways',
    drinkScaleShowLabels: 'Show labels',
    drinkScaleSkipFillLevel: 'Skip fill level',
    enterWeightDisplayOrder: 'Display order',
    enterWeightOption: '"Enter weight" option',
    foodCode: 'Food code',
    foodName: 'Food name',
    guideImage: 'Guide image',
    guideImageConversionFactor: 'Conversion factor',
    guideImageDescription: 'Description',
    guideImageDisplayOrder: 'Display order',
    guideImageId: 'Guide image ID',
    guideImageShowLabels: 'Show labels',
    guideImageVisibility: 'Visibility',
    milkOnCereal: 'Milk on cereal',
    milkOnCerealConversionFactor: 'Conversion factor',
    milkOnCerealDescription: 'Description',
    milkOnCerealDisplayOrder: 'Display order',
    milkOnCerealPathways: 'Pathways',
    milkOnCerealShowLabels: 'Show labels',
    pizza: 'Pizza',
    pizzaConversionFactor: 'Conversion factor',
    pizzaDescription: 'Description',
    pizzaDisplayOrder: 'Display order',
    pizzaPathways: 'Pathways',
    pizzaShowLabels: 'Show labels',
    pizzaV2: 'Pizza (Version 2)',
    pizzaV2ConversionFactor: 'Conversion factor',
    pizzaV2Description: 'Description',
    pizzaV2DisplayOrder: 'Display order',
    pizzaV2Pathways: 'Pathways',
    pizzaV2ShowLabels: 'Show labels',
  },
  portionSizeReference: {
    baseImagePath: 'Base Image Path',
    choiceId: 'Choice ID',
    emptyLevel: 'Empty Level',
    fullLevel: 'Full Level',
    guideImageId: 'Guide Image ID',
    height: 'Height',
    imageMapId: 'Image Map ID',
    imageMapObjectId: 'Object ID',
    imagePath: 'Image Path',
    keywords: 'Keywords',
    navigationIndex: 'Navigation Index',
    outlineCoordinates: 'Outline Coordinates',
    overlayImagePath: 'Overlay Image Path',
    selectionImagePath: 'Selection Image Path',
    selectionImageMapId: 'Selection Image Map ID',
    setId: 'Set ID',
    version: 'Version',
    volumeMethod: 'Volume Method',
    volumeSamples: 'Volume Samples',
    weight: 'Weight',
    width: 'Width',
  },
  tags: {
    code: 'Code',
    tag: (index: number) => `Tag ${index}`,
  },
  standardUnits: {
    conversionFactor: 'Conversion factor',
    displayOrder: 'Display order',
    inlineEstimateIn: 'Inline estimate in',
    inlineHowMany: 'Inline how many',
    omitFoodName: 'Omit food name',
    pathways: 'Pathways',
    portionSizeOption: 'Portion size option',
    standardUnitId: 'Standard unit ID',
    unitWeight: 'Unit weight',
  },
  standardUnitRefs: {
    locale: 'Locale',
    code: 'Code',
    name: 'Name',
    icon: 'Icon',
  },
  standardUnitRefsLocalised: {
    estimateIn: 'Estimate in',
    howMany: 'How many',
  },
  synonymSets: {
    locale: 'Locale',
    synonyms: 'Synonyms',
  },
} as const;

export const XLSX_COLUMN_NAMES_V2_0 = {
  associatedFoods: {
    ...XLSX_COLUMN_NAMES.associatedFoods,
    language: 'Language',
    ...XLSX_COLUMN_NAMES.associatedFoodsLocalised,
  },
  standardUnitRefs: {
    ...XLSX_COLUMN_NAMES.standardUnitRefs,
    ...XLSX_COLUMN_NAMES.standardUnitRefsLocalised,
  },
} as const;

const LOCALISED_HEADER_REGEX = /^(.+) \(([^()]+)\)$/;

export function localisedHeader(base: string, language: string): string {
  return `${base} (${language})`;
}

export function parseLocalisedHeader(header: string): { base: string; language: string } | undefined {
  const match = LOCALISED_HEADER_REGEX.exec(header.trim());

  if (!match)
    return undefined;

  return {
    base: match[1].trim(),
    language: match[2].trim(),
  };
}

export function sortLanguages(languages: Iterable<string>): string[] {
  return [...languages].toSorted((a, b) => a === 'en'
    ? -1
    : b === 'en'
      ? 1
      : a.localeCompare(b));
}
