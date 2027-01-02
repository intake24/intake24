import { resolve } from 'node:path';

import dotenv from 'dotenv';

dotenv.config({
  path: resolve('../../apps/api/.env'),
});

// Same truthy values as z.stringbool() in src/config.ts
const truthy = [
  'true',
  '1',
  'yes',
  'on',
  'y',
  'enabled',
];

function connection(prefix) {
  const env = name => process.env[`${prefix}_${name}`];

  return {
    url: env('URL'),
    host: env('HOST'),
    port: env('PORT'),
    database: env('DATABASE'),
    username: env('USERNAME'),
    password: env('PASSWORD'),
    dialect: 'postgres',
    dialectOptions: {
      ssl: truthy.includes(env('SSL')?.toLowerCase()),
    },
    migrationStorage: 'sequelize',
    migrationStorageTableName: 'sequelize_meta',
  };
}

/**
 * @param {'FOODS' | 'SYSTEM'} database
 */
export function sequelizeConfig(database) {
  return {
    development: connection(`DB_DEV_${database}`),
    test: connection(`DB_TEST_${database}`),
    production: connection(`DB_${database}`),
  };
}
