// A zone with its table, made in `a` through Tables' operations, for a spec that needs a table of its own: one that seats
// it (SALE-F19, SALE-F20) or an assistant's card that names it. `gone` deletes both after the run.
import { type BrowserContext, expect } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';

export interface ZoneWithTable {
  zoneId: string;
  tableId: string;
  gone: () => Promise<void>;
}

/** The zone `zone` and its table `number`, for four, in a context already signed in to hub `a`; `gone` deletes the
 *  table and then its zone. */
export async function zoneWithTable(context: BrowserContext, zone: string, number: string): Promise<ZoneWithTable> {
  const created = await api<{ id: string }>(context, A, 'POST', '/table/zones', { name: zone });
  expect(created.status, `zone ${JSON.stringify(created.data)}`).toBe(201);
  const table = await api<{ id: string }>(context, A, 'POST', '/table/tables', { zone_id: created.data.id, number, capacity: 4 });
  expect(table.status, `table ${JSON.stringify(table.data)}`).toBe(201);
  const [zoneId, tableId] = [created.data.id, table.data.id];
  const gone = async (): Promise<void> => {
    for (const [path, id] of [['/table/tables/delete', tableId], ['/table/zones/delete', zoneId]]) {
      const deleted = await api(context, A, 'POST', path, { id });
      expect(deleted.status, `${path} ${JSON.stringify(deleted.data)}`).toBe(200);
    }
  };
  return { zoneId, tableId, gone };
}
