import { Op } from 'sequelize';

import { Permission } from '@intake24/db';

export default () => {
  const names = Array.from({ length: 7 }, (_, i) => `stream-test-${i}`);
  const options = {
    where: {
      name: { [Op.like]: 'stream-test-%' },
    },
    order: [
      ['name', 'ASC'],
    ] as [string, string][],
    batchSize: 3,
  };

  const collect = async (stream: AsyncIterable<any>) => {
    const items = [];
    for await (const item of stream)
      items.push(item);
    return items;
  };

  beforeAll(async () => {
    await Permission.bulkCreate(names.map(name => ({ name, displayName: name })));
  });

  afterAll(async () => {
    await Permission.destroy({ where: options.where });
  });

  it('should stream all records across batch boundaries', async () => {
    const items = await collect(Permission.findAllWithStream({
      ...options,
      transform: (item: Permission) => item.name,
    }));

    expect(items).toEqual(names);
  });

  it('should stream records from offset up to limit', async () => {
    const items = await collect(Permission.findAllWithStream({
      ...options,
      offset: 2,
      limit: 4,
      transform: (item: Permission) => item.name,
    }));

    expect(items).toEqual(names.slice(2, 6));
  });
};
