// @vitest-environment node
// flow: ninguno — e2e harness
// The zone with its table that a spec makes in `a` for a table of its own (table-zone.ts): made through Tables' API, the
// zone first, and deleted with `gone`, the table first; a refusal fails the spec where it happened.
import type { BrowserContext } from '@playwright/test';
import { describe, expect, it } from 'vitest';

import { A } from './stack';
import { zoneWithTable } from './table-zone';

/** A person signed in on `a` whose POSTs are recorded and answered in turn with `answers`; 200 once they run out. */
function signedIn(answers: { status: number; body: unknown }[]) {
  const posted: { path: string; data: unknown }[] = [];
  const context = {
    cookies: async () => [{ name: 'csrftoken', value: 'of-a', domain: new URL(A).hostname }],
    request: {
      post: async (url: string, options: { data: unknown }) => {
        posted.push({ path: url.slice(`${A}/api`.length), data: options.data });
        const { status, body } = answers.shift() ?? { status: 200, body: {} };
        return { status: () => status, text: async () => JSON.stringify(body) };
      },
    },
  } as unknown as BrowserContext;
  return { context, posted };
}

const MADE = [
  { status: 201, body: { id: 'zone-1' } },
  { status: 201, body: { id: 'table-1' } },
];

describe('zoneWithTable', () => {
  it("makes the zone, then its table for four, through Tables' API, and gives both ids", async () => {
    const { context, posted } = signedIn([...MADE]);

    const made = await zoneWithTable(context, 'E2E Sala', '12');

    expect(made).toMatchObject({ zoneId: 'zone-1', tableId: 'table-1' });
    expect(posted).toEqual([
      { path: '/table/zones', data: { name: 'E2E Sala' } },
      { path: '/table/tables', data: { zone_id: 'zone-1', number: '12', capacity: 4 } },
    ]);
  });

  it('deletes the table, then its zone, with `gone`', async () => {
    const { context, posted } = signedIn([...MADE]);
    const made = await zoneWithTable(context, 'E2E Sala', '12');

    await made.gone();

    expect(posted.slice(2)).toEqual([
      { path: '/table/tables/delete', data: { id: 'table-1' } },
      { path: '/table/zones/delete', data: { id: 'zone-1' } },
    ]);
  });

  it('fails when Tables refuses the table', async () => {
    const { context } = signedIn([MADE[0], { status: 409, body: { error: { code: 'table.number_taken' } } }]);

    await expect(zoneWithTable(context, 'E2E Sala', '12')).rejects.toThrow('table.number_taken');
  });

  it('fails when Tables refuses to delete the table', async () => {
    const { context } = signedIn([...MADE, { status: 409, body: { error: { code: 'table.table_in_use' } } }]);
    const made = await zoneWithTable(context, 'E2E Sala', '12');

    await expect(made.gone()).rejects.toThrow('/table/tables/delete');
  });
});
