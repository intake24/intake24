import type { CamelCase, KebabCase, PascalCase } from 'type-fest';

import { camelCase } from 'lodash-es';
import { customAlphabet, nanoid } from 'nanoid';
import pluralize from 'pluralize';
import slugify from 'slugify';

import { isSecurableType } from '../security';

export function capitalize(string: string): string {
  return string
    ? string.at(0)?.toUpperCase() + string.substring(1)
    : '';
}

/**
 * Convert string to kebab case
 *
 * @param {string} string
 */
export function kebabCase<T extends string>(string: T): KebabCase<T> {
  return string
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase() as KebabCase<T>;
}

export function modelToResource<T extends string>(modelType: T): KebabCase<T> {
  return kebabCase(pluralize.plural(modelType)) as KebabCase<T>;
}

export function modelToRequestParam<T extends string>(modelType: T): `${CamelCase<T>}Id` {
  return `${camelCase(modelType)}Id` as `${CamelCase<T>}Id`;
}

export function resourceToModel<T extends string>(resource: T): PascalCase<T> {
  const model = (pluralize.singular(camelCase(resource)));
  return `${model.charAt(0).toUpperCase() + model.slice(1)}` as PascalCase<T>;
}

export function resourceToRequestParam<T extends string>(resource: T): `${CamelCase<T>}Id` {
  return `${camelCase(pluralize.singular(resource))}Id` as `${CamelCase<T>}Id`;
}

export function securableToResource(securableType: any): string {
  if (!isSecurableType(securableType))
    throw new Error('Invalid securable type');

  return modelToResource(securableType);
}

/**
 * Generate random string with optional custom size / alphabet
 *
 * @param {number} size
 * @param {(string | null)} [alphabet]
 * @returns {string}
 */
export function randomString(size: number, alphabet?: string | null): string {
  if (!alphabet)
    return nanoid(size);

  return customAlphabet(alphabet, size)();
}

export function offsetToExcelColumn(offset: number | null | undefined): string | null {
  if (offset == null)
    return null;

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = '';
  let currOffset = offset;

  while (currOffset > letters.length - 1) {
    const d = Math.floor(currOffset / letters.length) - 1;
    const rem = currOffset % letters.length;

    result = letters.charAt(rem) + result;
    currOffset = d;
  }

  return letters.charAt(currOffset) + result;
}

export function excelColumnToOffset(column: string): number {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const currColumn = column.toUpperCase();
  let result = 0;
  let f = 1;

  for (let i = currColumn.length - 1; i >= 0; i -= 1) {
    result += f * (letters.indexOf(currColumn.charAt(i)) + 1);
    f *= 26;
  }

  return result - 1;
}

/**
 * Convention helper for standard unit code
 * - historically snake_case was used
 */
export function toStandardUnitId(value: string): string {
  return slugify(value, { replacement: '_', lower: true, strict: true });
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
