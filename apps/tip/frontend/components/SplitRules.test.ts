// Tip pooling → «Rules» (TIP-F08, TIP-F09): the live rules of the split (`tip.policy.get`), a row
// per rule with how it is shared, its pool and its tip-outs; «+» and «Edit» open the rule's window, «Delete» asks first.
// Every state: loading, empty, error, reconnecting, the app off and a session without the permission.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { BYE, errorFrame, flush } from '../../../../base/frontend/__tests__/mount-in-shell';
import { confirm } from '../__tests__/confirm-spy';
import { MANAGER, mountTip } from '../__tests__/mount-tip';
import type { PolicyOut, RuleOut } from '../operations/split';
import RuleFormModal from './RuleFormModal.vue';
import SplitRules from './SplitRules.vue';

vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/confirm-spy')).componentsConfirming(original));
beforeEach(() => confirm.mockReset());

const OP = 'tip.policy.get';
/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */
const PHONE_BOX_PX = 356;

const FLOOR: RuleOut = {
  id: 'r1',
  name: 'Floor pool',
  split_by: 'hours',
  roles: [
    { role_id: 'k', role_name: 'Kitchen', points: '0.50' },
    { role_id: 'w', role_name: 'Waiter', points: '1.00' },
  ],
  tip_outs: [{ from_role_id: 'w', from_role_name: 'Waiter', to_role_id: 'b', to_role_name: 'Bar', percent: '2.00', base: 'sales' }],
  created_at: '2026-11-25T09:00:00Z',
  updated_at: '2026-11-25T09:00:00Z',
};
const BAR: RuleOut = { ...FLOOR, id: 'r2', name: 'Bar', split_by: 'equal', roles: [], tip_outs: [] };
const POLICY: PolicyOut = { rules: [FLOOR, BAR] };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountTip(SplitRules, { path: '/tip/split', locale, session: MANAGER });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (i: number) => rowCells(m.wrapper, m.wrapper.findAll('[data-testid="tip-split-rules-row"]')[i].attributes('data-id') ?? '');
  const form = () => m.wrapper.findComponent(RuleFormModal);
  const show = (policy: PolicyOut) => m.result(OP, policy);
  async function emit(event: string, ...args: unknown[]) {
    table().vm.$emit(event, ...args);
    await flush();
  }
  async function fail(code: string) {
    m.net.lastStream().push(errorFrame(m.subId(OP), code));
    await flush();
  }
  return { ...m, table, prop, cells, form, show, emit, fail };
}

describe('SplitRules: the rules', () => {
  it('follows the rules, loading until the first result', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{}]);
    expect(s.prop('loading')).toBe(true);
    expect(s.prop<{ loading: string }>('labels').loading).toBe('Loading the rules…');
    await s.show(POLICY);
    expect(s.prop('loading')).toBe(false);
  });

  it('paints a row per rule: how it is shared, the pool with its points and the tip-outs', async () => {
    const s = await setup();
    await s.show(POLICY);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual([
      'Rule',
      'How it is shared',
      'Roles of the pool',
      'Tip-outs to another role',
    ]);
    expect(s.cells(0)).toEqual(['Floor pool', 'By clocked hours', 'Kitchen 0.5 · Waiter 1', 'Waiter → Bar: 2% of sales']);
    expect(s.cells(1)).toEqual(['Bar', 'In equal parts', '—', '—']);
    expect(s.table().props()).toMatchObject({ addable: true, testid: 'tip-split-rules' });
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the rule’s name; how it is shared, the pool and the tip-outs wait whole under the row', async () => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(PHONE_BOX_PX);
      const s = await setup();
      await s.show(POLICY);
      expect(columnHeaders(s.wrapper)).toEqual(['Rule']);
      expect(await openRow(s.wrapper, 'r1')).toEqual({
        'How it is shared': 'By clocked hours',
        'Roles of the pool': 'Kitchen 0.5 · Waiter 1',
        'Tip-outs to another role': 'Waiter → Bar: 2% of sales',
      });
    });
  });

  it('without rules says each tip is whoever served’s', async () => {
    const s = await setup();
    await s.show({ rules: [] });
    expect((s.wrapper.findComponent(EmptyState as unknown as Component).props() as Record<string, unknown>).heading).toBe(
      'No distribution: each tip belongs to whoever served.',
    );
  });

  it('«+» opens an empty window and «Edit» opens the rule’s', async () => {
    const s = await setup();
    await s.show(POLICY);
    expect(s.form().props('open')).toBe(false);
    await s.emit('add');
    expect([s.form().props('open'), s.form().props('rule')]).toEqual([true, null]);
    s.form().vm.$emit('update:open', false);
    await s.emit('action', { actionId: 'edit', row: FLOOR });
    expect([s.form().props('open'), s.form().props('rule')]).toEqual([true, FLOOR]);
  });

  it('the actions of a row: «Edit» and «Delete», as icons', async () => {
    const s = await setup();
    await s.show(POLICY);
    expect(s.prop<Array<{ id: string; icon: string }>>('actions').map(({ id, icon }) => [id, icon])).toEqual([
      ['edit', 'ion:create-outline'],
      ['delete', 'ion:trash-outline'],
    ]);
  });

  it('«Delete» asks first and, confirmed, deletes the rule by its id', async () => {
    const s = await setup();
    await s.show(POLICY);
    confirm.mockResolvedValue(true);
    s.answer(200, FLOOR);
    await s.emit('action', { actionId: 'delete', row: FLOOR });
    expect(confirm).toHaveBeenCalledWith({
      title: 'Delete the rule',
      message: 'Floor pool — It no longer counts in the preview.',
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      confirmIcon: 'ion:trash-outline',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/tip/rules/delete', query: {}, body: { id: 'r1' } }]);
  });

  it('«Delete» not confirmed deletes nothing', async () => {
    const s = await setup();
    await s.show(POLICY);
    confirm.mockResolvedValue(false);
    await s.emit('action', { actionId: 'delete', row: FLOOR });
    expect(s.sent()).toEqual([]);
  });

  it('a deletion the server refuses is said above the list, with its words', async () => {
    const s = await setup();
    await s.show(POLICY);
    confirm.mockResolvedValue(true);
    s.answer(404, { error: { code: 'tip.rule_not_found', message: 'That rule no longer exists.' } });
    await s.emit('action', { actionId: 'delete', row: FLOOR });
    const notice = s.find('tip-split-rules-error').text();
    expect(notice).toContain('The rule could not be deleted.');
    expect(notice).toContain('That rule no longer exists.');
  });

  it('while the stream reconnects keeps the rules and says «Reconnecting…»', async () => {
    const s = await setup();
    await s.show(POLICY);
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.find('tip-split-rules-reconnecting').text()).toBe('Reconnecting…');
    expect(s.cells(0)[0]).toBe('Floor pool');
  });

  it('a read that fails is the table’s error with Retry; the app off or no permission replaces the list', async () => {
    const s = await setup();
    await s.fail('tip.boom');
    expect([s.prop('error'), s.prop<{ loadError: string }>('labels').loadError]).toEqual(['msg tip.boom', 'The rules could not be loaded.']);
    await s.fail('app_inactive');
    expect(s.find('tip-split-rules-inactive').exists()).toBe(true);
    expect(s.table().exists()).toBe(false);
    await s.fail('permission_denied');
    expect(s.find('tip-split-rules-forbidden').exists()).toBe(true);
  });
});

describe('SplitRules: in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(POLICY);
    expect(s.cells(0)).toEqual(['Floor pool', 'Por horas fichadas', 'Kitchen 0,5 · Waiter 1', 'Waiter → Bar: 2 % de las ventas']);
    expect(s.cells(1)[1]).toBe('A partes iguales');
    expect(s.prop<{ add: string }>('labels').add).toBe('Nueva regla');
  });
});
