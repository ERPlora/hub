// The report's view «To pay» (TIP-F13, TIP-F12): what is owed to the team as of today, the pending payout above and a
// line per person with what was paid and what is pending, as `tip.payout.due` gives them; with its loading, empty and
// error states.
import { DataTable, EmptyState, StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { words } from '../../../../base/frontend/__tests__/mount-in-shell';
import { mountTip } from '../__tests__/mount-tip';
import type { PendingOut } from '../operations/payouts';
import PayoutDueTable from './PayoutDueTable.vue';

const DUE: PendingOut = {
  rows: [
    { member_id: 'm-ana', member_name: 'Ana Gil', owed: 360, paid: 0, pending: 360 },
    { member_id: 'm-bea', member_name: 'Bea Gil', owed: 700, paid: 1000, pending: -300 },
  ],
  pending: 360,
};

async function setup(props: { due?: PendingOut; loading?: boolean; error?: string } = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountTip(PayoutDueTable, { locale, props: { due: DUE, loading: false, ...props } });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const figure = () => m.wrapper.findComponent(StatCard as unknown as Component).props() as Record<string, unknown>;
  const cells = (i: number) => m.wrapper.findAll('[data-testid="tip-report-due-row"]')[i].findAll('[role="cell"]').map((cell) => words(cell.element));
  return { ...m, table, prop, figure, cells };
}

describe('PayoutDueTable', () => {
  it('says the pending payout above and a line per person with what was paid and what is pending', async () => {
    const s = await setup();
    expect([s.figure().label, s.figure().value, s.figure().testid]).toEqual(['Pending payout', '€3.60', 'tip-report-due-pending']);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Person', 'Paid', 'Pending']);
    expect(s.cells(0)).toEqual(['Ana Gil', '€0.00', '€3.60']);
    expect(s.cells(1)).toEqual(['Bea Gil', '€10.00', '-€3.00']);
    expect(s.table().props()).toMatchObject({ views: ['table', 'cards'], testid: 'tip-report-due', loading: false });
  });

  it('loads its figure and its lines until they arrive', async () => {
    const s = await setup({ due: undefined, loading: true });
    expect([s.figure().loading, s.prop('loading')]).toEqual([true, true]);
    expect(s.prop<{ loading: string }>('labels').loading).toBe('Loading the report…');
  });

  it('with nobody to pay says «No tips to pay.»', async () => {
    const s = await setup({ due: { rows: [], pending: 0 } });
    const empty = s.wrapper.findComponent(EmptyState as unknown as Component).props() as Record<string, unknown>;
    expect(empty.heading).toBe('No tips to pay.');
    expect(s.figure().value).toBe('€0.00');
  });

  it('a read that fails is the table’s error, and «Retry» asks for it again', async () => {
    const s = await setup({ error: 'msg tip.boom' });
    expect([s.prop('error'), s.prop<{ loadError: string }>('labels').loadError]).toEqual(['msg tip.boom', 'The report could not be loaded.']);
    s.table().vm.$emit('retry');
    expect(s.wrapper.emitted('retry')).toEqual([[]]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    expect(s.figure().label).toBe('Pendiente de pagar');
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Persona', 'Pagado', 'Pendiente']);
    expect(s.cells(0)).toEqual(['Ana Gil', '0,00 €', '3,60 €']);
  });
});
