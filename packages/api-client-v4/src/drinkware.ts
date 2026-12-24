import type { BaseClientV4 } from './base-client-v4';
import type { CreateResult } from './create-response';
import type { Dictionary, LocaleTranslation } from '@intake24/common/types';
import type {
  CreateDrinkwareSetInput,
  DrinkwareScaleEntry,
  DrinkwareScaleV2Entry,
  DrinkwareScaleVolumeMethod,
  DrinkwareSetEntry,
} from '@intake24/common/types/http/admin';

import { FormData } from 'formdata-node';
import { mapValues, pick } from 'lodash-es';

import { parseCreateResponse } from './create-response';
import { fileFromPathWithType } from './form-data-helpers';

export interface DrinkwareScaleUpdate {
  label: LocaleTranslation;
  baseImagePath: string;
  outlineCoordinates: number[];
  volumeSamples: number[];
  volumeMethod: DrinkwareScaleVolumeMethod;
}

// Bracket keys are parsed back into nested objects/arrays by multer on the API side
function appendLabel(formData: FormData, label: LocaleTranslation) {
  for (const [locale, text] of Object.entries(label)) {
    if (text !== null)
      formData.append(`label[${locale}]`, text);
  }
}

function appendNumbers(formData: FormData, name: string, values: number[]) {
  values.forEach((value, index) => formData.append(`${name}[${index}]`, value));
}

export class DrinkwareApiV4 {
  private static readonly apiPath = '/api/admin/images/drinkware-sets';

  private readonly baseClient: BaseClientV4;
  constructor(baseClient: BaseClientV4) {
    this.baseClient = baseClient;
  }

  public async create(set: CreateDrinkwareSetInput): Promise<CreateResult<DrinkwareSetEntry>> {
    const response = await this.baseClient.postResponse<DrinkwareSetEntry>(
      DrinkwareApiV4.apiPath,
      set,
    );
    return parseCreateResponse(response, this.baseClient.logger);
  }

  public async update(setId: string, update: CreateDrinkwareSetInput, scales: Dictionary<DrinkwareScaleUpdate>): Promise<DrinkwareSetEntry> {
    const formData = new FormData();

    formData.set('id', update.id);
    formData.set('description', update.description);
    formData.set('imageMapId', update.imageMapId);
    formData.set('scales', JSON.stringify(mapValues(scales, scale => pick(scale, [
      'label',
      'outlineCoordinates',
      'volumeSamples',
      'volumeMethod',
    ]))));

    for (const [scaleId, scale] of Object.entries(scales)) {
      const file = await fileFromPathWithType(scale.baseImagePath);
      formData.set(`baseImage[${scaleId}]`, file);
    }

    return await this.baseClient.put<DrinkwareSetEntry>(
      `${DrinkwareApiV4.apiPath}/${setId}`,
      formData,
    );
  }

  public async get(setId: string): Promise<DrinkwareSetEntry | null> {
    return this.baseClient.getOptional<DrinkwareSetEntry>(`${DrinkwareApiV4.apiPath}/${setId}`);
  }

  public async deleteAllScales(setId: string): Promise<void> {
    return await this.baseClient.delete(`${DrinkwareApiV4.apiPath}/${setId}/scales`);
  }

  public async createScaleV1(
    drinkwareSetId: string,
    choiceId: string,
    width: number,
    height: number,
    emptyLevel: number,
    fullLevel: number,
    baseImagePath: string,
    overlayImagePath: string,
    label: LocaleTranslation,
    volumeSamples: number[],
    updateOnConflict: boolean = false,
  ): Promise<CreateResult<DrinkwareScaleEntry>> {
    const formData = new FormData();

    appendLabel(formData, label);
    formData.set('width', width);
    formData.set('height', height);
    formData.set('emptyLevel', emptyLevel);
    formData.set('fullLevel', fullLevel);
    appendNumbers(formData, 'volumeSamples', volumeSamples);
    formData.set('baseImage', await fileFromPathWithType(baseImagePath));
    formData.set('overlayImage', await fileFromPathWithType(overlayImagePath));

    const response = await this.baseClient.postResponse<DrinkwareScaleEntry>(
      `${DrinkwareApiV4.apiPath}/${drinkwareSetId}/scales/${choiceId}/v1`,
      formData,
      { updateOnConflict },
    );

    return parseCreateResponse(response, this.baseClient.logger);
  }

  public async createScaleV2(
    drinkwareSetId: string,
    choiceId: string,
    baseImagePath: string,
    label: LocaleTranslation,
    outlineCoordinates: number[],
    volumeSamples: number[],
    volumeMethod: DrinkwareScaleVolumeMethod,
    updateOnConflict: boolean = false,
  ): Promise<CreateResult<DrinkwareScaleV2Entry>> {
    const formData = new FormData();

    appendLabel(formData, label);
    appendNumbers(formData, 'outlineCoordinates', outlineCoordinates);
    appendNumbers(formData, 'volumeSamples', volumeSamples);
    formData.set('volumeMethod', volumeMethod);
    formData.set('image', await fileFromPathWithType(baseImagePath));

    const response = await this.baseClient.postResponse<DrinkwareScaleV2Entry>(
      `${DrinkwareApiV4.apiPath}/${drinkwareSetId}/scales/${choiceId}/v2`,
      formData,
      { updateOnConflict },
    );

    return parseCreateResponse(response, this.baseClient.logger);
  }

  public async getScales(
    drinkwareSetId: string,
  ): Promise<(DrinkwareScaleEntry | DrinkwareScaleV2Entry)[] | null> {
    return this.baseClient.getOptional<(DrinkwareScaleEntry | DrinkwareScaleV2Entry)[]>(
      `${DrinkwareApiV4.apiPath}/${drinkwareSetId}/scales`,
    );
  }

  public async getScale(
    drinkwareSetId: string,
    choiceId: string,
  ): Promise<DrinkwareScaleEntry | DrinkwareScaleV2Entry | null> {
    return this.baseClient.getOptional<DrinkwareScaleEntry | DrinkwareScaleV2Entry>(
      `${DrinkwareApiV4.apiPath}/${drinkwareSetId}/scales/${choiceId}`,
    );
  }
}
