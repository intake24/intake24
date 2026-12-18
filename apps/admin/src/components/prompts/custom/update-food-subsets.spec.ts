import type { ListOption } from '@intake24/common/types';

import { describe, expect, it } from 'vitest';

import { updateFoodSubsetKey, updateFoodSubsetsLimit } from '@intake24/common/prompts';

import {
  countUpdateFoodSubsets,
  generateUpdateFoodSubsets,
  hasDuplicateOptionValues,
  isValidUpdateFoodSubset,
  keepValidUpdateFoodSubsets,
} from './update-food-subsets';

function option(value: string, exclusive = false): ListOption {
  return { label: `label-${value}`, value, exclusive };
}

describe('isValidUpdateFoodSubset', () => {
  const options = [
    option('a'),
    option('b'),
    option('none', true),
  ];

  it('should accept a subset of non-exclusive options', () => {
    expect(isValidUpdateFoodSubset(['a', 'b'], options)).toBe(true);
  });

  it('should accept an exclusive option on its own', () => {
    expect(isValidUpdateFoodSubset(['none'], options)).toBe(true);
  });

  it('should reject an exclusive option combined with others', () => {
    expect(isValidUpdateFoodSubset(['a', 'none'], options)).toBe(false);
  });

  it('should reject values missing from the options', () => {
    expect(isValidUpdateFoodSubset(['a', 'c'], options)).toBe(false);
  });

  it('should reject an empty subset', () => {
    expect(isValidUpdateFoodSubset([], options)).toBe(false);
  });

  it('should reject duplicate values', () => {
    expect(isValidUpdateFoodSubset(['a', 'a'], options)).toBe(false);
  });
});

describe('countUpdateFoodSubsets', () => {
  it('should count all non-empty subsets of non-exclusive options', () => {
    expect(countUpdateFoodSubsets([
      option('a'),
      option('b'),
      option('c'),
    ])).toBe(7);
  });

  it('should count each exclusive option as a single subset', () => {
    expect(countUpdateFoodSubsets([
      option('a'),
      option('b'),
      option('x', true),
      option('y', true),
    ])).toBe(5);
  });

  it('should return zero for no options', () => {
    expect(countUpdateFoodSubsets([])).toBe(0);
  });

  it('should not overflow for large option lists', () => {
    const options = Array.from({ length: 64 }, (_, idx) => option(`${idx}`));
    expect(countUpdateFoodSubsets(options)).toBeGreaterThan(updateFoodSubsetsLimit);
  });
});

describe('generateUpdateFoodSubsets', () => {
  it('should generate every valid subset once', () => {
    const options = [
      option('a'),
      option('b'),
      option('c'),
      option('none', true),
    ];
    const subsets = generateUpdateFoodSubsets(options);
    const keys = subsets.map(updateFoodSubsetKey);

    expect(subsets).toHaveLength(countUpdateFoodSubsets(options));
    expect(new Set(keys).size).toBe(keys.length);
    expect(subsets.every(subset => isValidUpdateFoodSubset(subset, options))).toBe(true);
  });

  it('should order subsets by size with exclusive options last', () => {
    const subsets = generateUpdateFoodSubsets([
      option('a'),
      option('b'),
      option('none', true),
    ]);

    expect(subsets).toEqual([
      ['a'],
      ['b'],
      ['a', 'b'],
      ['none'],
    ]);
  });

  it('should throw when the subset count exceeds the limit', () => {
    const options = Array.from({ length: 6 }, (_, idx) => option(`${idx}`));

    expect(() => generateUpdateFoodSubsets(options)).toThrow();
  });

  it('should throw when option values are duplicated', () => {
    expect(() => generateUpdateFoodSubsets([
      option('a'),
      option('a'),
    ])).toThrow();
  });
});

describe('keepValidUpdateFoodSubsets', () => {
  const options = [
    option('a'),
    option('b'),
    option('none', true),
  ];

  it('should keep valid unique subsets in order', () => {
    const subsets = [
      {
        options: ['b'],
      },
      {
        options: ['a', 'b'],
      },
      {
        options: ['none'],
      },
    ];

    expect(keepValidUpdateFoodSubsets(subsets, options)).toEqual(subsets);
  });

  it('should drop invalid subsets', () => {
    const subsets = [
      {
        options: ['a'],
      },
      {
        options: ['a', 'none'],
      },
      {
        options: ['missing'],
      },
    ];

    expect(keepValidUpdateFoodSubsets(subsets, options)).toEqual([
      {
        options: ['a'],
      },
    ]);
  });

  it('should keep only the first subset of an order-insensitive duplicate', () => {
    const first = {
      options: ['a', 'b'],
      id: 1,
    };
    const subsets = [
      first,
      {
        options: ['b', 'a'],
        id: 2,
      },
    ];

    expect(keepValidUpdateFoodSubsets(subsets, options)).toEqual([first]);
  });

  it('should return the kept subset objects unchanged', () => {
    const subsets = [
      {
        options: ['a'],
      },
    ];

    expect(keepValidUpdateFoodSubsets(subsets, options)[0]).toBe(subsets[0]);
  });
});

describe('hasDuplicateOptionValues', () => {
  it('should detect duplicate option values', () => {
    expect(hasDuplicateOptionValues([
      option('a'),
      option('b'),
      option('a', true),
    ])).toBe(true);
  });

  it('should accept unique option values', () => {
    expect(hasDuplicateOptionValues([
      option('a'),
      option('b'),
    ])).toBe(false);
  });

  it('should accept an empty option list', () => {
    expect(hasDuplicateOptionValues([])).toBe(false);
  });
});
