// What the three configuration lists of Customers (Groups, Tags and Custom fields) do with a row: «Edit» and a tap on
// the row open it in its window at an address of its own, for whoever configures the customers, and a link to one the
// list does not show reads it by its id; «Delete» asks in its own dialog, for whoever may delete. Each list says who
// configures and who deletes.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, mountCustomer, type MountOptions } from '../__tests__/mount-customer';
import type { TagRow } from '../../../../frontend/generated/operation-types/customer';
import { useConfigRows } from './useConfigRows';

const ROWS: TagRow[] = [{ id: 't1', name: 'Regular', color: 'primary', is_active: true, customer_count: 2 }];
const ELSEWHERE: TagRow = { id: 't9', name: 'Mornings', color: 'success', is_active: true, customer_count: 0 };
const DETAIL = '/api/customer/tags/detail';

async function setup(may: { configure: boolean; delete: boolean } = { configure: true, delete: true }, options: MountOptions = {}) {
  let rows: ReturnType<typeof useConfigRows<TagRow>> | undefined;
  const Host = defineComponent({
    setup() {
      rows = useConfigRows<TagRow>({
        detail: 'customer.tag.detail',
        rows: () => ROWS,
        readError: 'customer.tags.loadError',
        canConfigure: ref(may.configure),
        canDelete: ref(may.delete),
      });
      return () => h('div');
    },
  });
  const m = await mountCustomer(Host, options);
  await flush();
  if (!rows) throw new Error('not mounted');
  return { ...m, rows };
}

describe('useConfigRows', () => {
  it('offers «Edit» to whoever configures and «Delete» to whoever may delete', async () => {
    const ids = async (configure: boolean, remove: boolean) => (await setup({ configure, delete: remove })).rows.actions.value.map((action) => action.id);
    expect(await ids(true, true)).toEqual(['edit', 'delete']);
    expect(await ids(true, false)).toEqual(['edit']);
    expect(await ids(false, false)).toEqual([]);
  });

  it('«Edit» opens the row in its window at its address; «Delete» names it to its dialog', async () => {
    const s = await setup();
    s.rows.onAction({ actionId: 'edit', row: ROWS[0] });
    await flush();
    expect([s.rows.record.value, s.rows.open.value, s.rows.shown.value]).toEqual(['t1', true, ROWS[0]]);
    s.rows.onAction({ actionId: 'delete', row: ROWS[0] });
    expect(s.rows.deleting.value).toEqual({ id: 't1', name: 'Regular' });
  });

  it('a link to one the list does not show reads it by its id, for whoever configures', async () => {
    const s = await setup(undefined, { answers: { [DETAIL]: [200, ELSEWHERE] } });
    s.rows.record.value = 't9';
    await flush();
    expect(s.sent()).toEqual([{ method: 'GET', path: DETAIL, query: { id: 't9' }, body: undefined }]);
    expect([s.rows.open.value, s.rows.shown.value]).toEqual([true, ELSEWHERE]);
  });

  it('who does not configure the customers gets no window from a link', async () => {
    const s = await setup({ configure: false, delete: false });
    s.rows.record.value = 't1';
    await flush();
    expect([s.rows.record.value, s.rows.open.value, s.sent()]).toEqual([null, false, []]);
  });
});
