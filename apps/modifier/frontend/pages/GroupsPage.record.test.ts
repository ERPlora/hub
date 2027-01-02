// Modifiers → Groups (MODIFIER-F04): a row opens the group's sheet over the list, and that sheet has an address of its
// own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when the group is not on
// the page of the list, read by its id, for everyone who sees the groups. Closing it takes it out of the address and
// Back closes it. The sheet carries «Copy link»; «New group» and «Edit» open the form, which has no address.
import { CopyLinkButton, DataTable } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import { type Component, nextTick } from 'vue';

import { afterIonic } from '../../../../base/frontend/__tests__/window-leaves';
import type { GroupOut } from '../../../../frontend/generated/operation-types/modifier';
import { EMPLOYEE, flush, type MountOptions, mountModifier, page } from '../__tests__/mount-modifier';
import GroupFormModal from '../components/GroupFormModal.vue';
import GroupSheet from '../components/GroupSheet.vue';
import GroupsPage from './GroupsPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const DETAIL = '/api/modifier/groups/detail';
const group = (id: string, name: string): GroupOut => ({
  id,
  name,
  kitchen_name: '',
  ticket_name: name,
  min_choices: 0,
  max_choices: 1,
  allow_repeat: false,
  is_required: false,
  choice_rule: 'Optional · max. 1',
  sort_order: 1,
  option_count: 0,
  default_count: 0,
  link_count: 0,
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
});
const ROWS = [group('g1', 'Doneness'), group('g2', 'Sauces')];
const SIDES = group('g9', 'Sides');

async function setup(options: MountOptions = {}) {
  const m = await mountModifier(GroupsPage, { path: '/modifier/groups', ...options });
  await m.live();
  await m.result('modifier.group.list', page(ROWS));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const sheet = () => m.wrapper.findComponent(GroupSheet);
  const shown = () => (sheet().exists() ? [sheet().props('open'), sheet().props('group')] : [false, null]);
  /** The record the table keeps in the address. */
  const record = () => (table().props() as Record<string, unknown>).record;
  const reads = () => m.sent().filter((call) => call.path === DETAIL);
  /** A tap on the row of `group`. */
  async function tap(group: GroupOut): Promise<void> {
    table().vm.$emit('rowClick', group);
    await flush();
  }
  /** The sheet's «Close». */
  async function close(): Promise<void> {
    sheet().vm.$emit('update:open', false);
    await flush();
  }
  return { ...m, table, sheet, shown, record, reads, tap, close };
}

describe('GroupsPage: the sheet of a group has its own address', () => {
  it('a tap on a row opens its sheet and names it to the table, which keeps it in the address', async () => {
    const s = await setup();
    await s.tap(ROWS[1]);
    expect([s.record(), ...s.shown()]).toEqual(['g2', true, ROWS[1]]);
    expect(s.reads()).toEqual([]);
  });

  it('a link to a group that is not on the page of the list reads it by its id and opens its sheet, also for whoever only reads the groups', async () => {
    const s = await setup({ session: EMPLOYEE, path: '/modifier/groups?open=g9&modal=record', answers: { [DETAIL]: [200, SIDES] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual([{ id: 'g9' }]);
    expect([s.record(), ...s.shown()]).toEqual(['g9', true, SIDES]);
  });

  it('closing the sheet takes it out of the address; Back closes it', async () => {
    const s = await setup();
    await s.tap(ROWS[0]);
    await s.close();
    expect([s.record(), s.shown()[0]]).toEqual([null, false]);
    await s.tap(ROWS[0]);
    s.table().vm.$emit('update:record', null);
    await flush();
    expect(s.shown()[0]).toBe(false);
  });

  it('the sheet leaves the page only once Ionic has finished closing it', async () => {
    const s = await setup();
    await s.tap(ROWS[0]);
    s.sheet().vm.$emit('update:open', false);
    s.sheet().vm.$emit('closed');
    // Ionic is still putting the sheet back where it was: taken out now, it throws.
    await nextTick();
    expect(s.sheet().exists()).toBe(true);
    await afterIonic();
    expect(s.sheet().exists()).toBe(false);
  });

  it('the sheet carries «Copy link»; «Edit» opens the form without an address', async () => {
    const s = await setup();
    await s.tap(ROWS[0]);
    expect(s.sheet().findComponent(CopyLinkButton).attributes('data-testid')).toBe('modifier-sheet-copy-link');
    await s.close();
    s.table().vm.$emit('action', { actionId: 'edit', row: ROWS[0] });
    await flush();
    expect([s.record(), s.wrapper.findComponent(GroupFormModal).props('open')]).toEqual([null, true]);
  });
});
