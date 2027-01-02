// The inbox's filters (EMAIL_INBOX-F11): «Status», «Assigned to» (Me, Unassigned or a person who sees the account),
// «Unread», «Customer», «Waiting for a reply» and «Received since» (a day), as the list's DataTable paints them (its
// panel, and its sheet on a phone); what they ask the server; and each one applied, named for its chip.
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { account, mountInbox } from '../__tests__/mount-inbox';
import type { EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { useInboxFilters } from './useInboxFilters';

let captured: ReturnType<typeof useInboxFilters> | undefined;

const Host = defineComponent({
  props: { accountId: { type: String, default: '' }, accounts: { type: Array as PropType<EmailAccountOut[]>, default: () => [] } },
  setup(props) {
    captured = useInboxFilters(() => props.accountId, () => props.accounts);
    return () => h('div');
  },
});

const TEAM = (rows: { id: string; name: string }[]) => ({ rows: rows.map((row) => ({ ...row, role: 'hub_employee' })), total: rows.length, limit: 20, offset: 0 });

async function setup(props: Record<string, unknown> = {}, answer: (path: string, query: Record<string, string>) => unknown = () => TEAM([])) {
  const m = await mountInbox(Host, {
    props,
    api: ({ url }) => {
      const parsed = new URL(url, 'http://a.localhost');
      return Response.json(answer(parsed.pathname, Object.fromEntries(parsed.searchParams)));
    },
  });
  const field = (key: string) => captured!.fields.value.find((f) => f.key === key)!;
  return { ...m, filters: captured!, field };
}

describe('useInboxFilters', () => {
  it('offers the six filters of the WORKBOOK, each named', async () => {
    const s = await setup();
    expect(s.filters.fields.value.map((f) => [f.key, f.type, f.label])).toEqual([
      ['status', 'select', 'Status'],
      ['assigned', 'lookup', 'Assigned to'],
      ['unread', 'boolean', 'Unread'],
      ['customer_id', 'lookup', 'Customer'],
      ['awaiting_reply', 'boolean', 'Waiting for a reply'],
      ['received_since', 'date', 'Received since'],
    ]);
  });

  it('asks the server what was applied, yes and no as such', async () => {
    const s = await setup();
    s.filters.filters.value = { status: 'pending', assigned: 'me', unread: 'true', awaiting_reply: 'false', received_since: '2026-12-01', customer_id: 'k1' };
    expect(s.filters.query.value).toEqual({
      status: 'pending',
      assigned: 'me',
      unread: true,
      awaiting_reply: false,
      received_since: '2026-12-01',
      customer_id: 'k1',
    });
  });

  it('offers «Me» and «Unassigned» first, then the people who see the chosen account', async () => {
    const s = await setup({ accountId: 'a1' }, (path, query) => (path === '/api/email_inbox/agents' && query.account_id === 'a1' ? TEAM([{ id: 'p2', name: 'Marta' }]) : TEAM([])));
    const load = (s.field('assigned') as { load: (q: string) => Promise<unknown> }).load;
    expect(await load('')).toEqual([
      { value: 'me', label: 'Me' },
      { value: 'none', label: 'Unassigned' },
      { value: 'p2', label: 'Marta' },
    ]);
  });

  it('in «All», gathers the people of every account of the person, once each', async () => {
    const accounts = [account({ id: 'a1' }), account({ id: 'a2' })];
    const s = await setup({ accounts }, (_path, query) =>
      query.account_id === 'a1' ? TEAM([{ id: 'p2', name: 'Marta' }]) : TEAM([{ id: 'p2', name: 'Marta' }, { id: 'p3', name: 'Diego' }]),
    );
    const load = (s.field('assigned') as { load: (q: string) => Promise<{ value: string }[]> }).load;
    expect((await load('')).map((o) => o.value)).toEqual(['me', 'none', 'p2', 'p3']);
  });

  it('looks a customer up in Customers by what is typed', async () => {
    const s = await setup({}, (path, query) => (path === '/api/customer/customers' && query.search === 'car' ? { rows: [{ id: 'k1', name: 'Carmen Ruiz' }], total: 1, limit: 20, offset: 0 } : {}));
    const load = (s.field('customer_id') as { load: (q: string) => Promise<unknown> }).load;
    expect(await load('car')).toEqual([{ value: 'k1', label: 'Carmen Ruiz' }]);
  });

  it('names each filter applied for its chip, with the name of what was picked', async () => {
    const s = await setup({ accountId: 'a1' }, () => TEAM([{ id: 'p2', name: 'Marta' }]));
    await (s.field('assigned') as { load: (q: string) => Promise<unknown> }).load('');
    s.filters.filters.value = { status: 'open', assigned: 'p2', unread: 'true', awaiting_reply: 'false', received_since: '2026-12-01' };
    expect(s.filters.chips.value).toEqual([
      { key: 'status', label: 'Status: Open' },
      { key: 'assigned', label: 'Assigned to: Marta' },
      { key: 'unread', label: 'Unread' },
      { key: 'awaiting_reply', label: 'Waiting for a reply: No' },
      { key: 'received_since', label: 'Received since: Dec 1' },
    ]);
  });

  it('names the person and the customer picked in their lookups, for the heading of a downloaded list', async () => {
    const s = await setup({ accountId: 'a1' }, (path) =>
      path === '/api/customer/customers' ? { rows: [{ id: 'k1', name: 'Carmen Ruiz' }], total: 1, limit: 20, offset: 0 } : TEAM([{ id: 'p2', name: 'Marta' }]),
    );
    await (s.field('assigned') as { load: (q: string) => Promise<unknown> }).load('');
    await (s.field('customer_id') as { load: (q: string) => Promise<unknown> }).load('car');
    s.filters.filters.value = { assigned: 'p2', customer_id: 'k1' };
    expect((s.field('assigned') as { selected?: unknown }).selected).toEqual({ value: 'p2', label: 'Marta' });
    expect((s.field('customer_id') as { selected?: unknown }).selected).toEqual({ value: 'k1', label: 'Carmen Ruiz' });
    s.filters.filters.value = { assigned: 'me' };
    expect((s.field('assigned') as { selected?: unknown }).selected).toEqual({ value: 'me', label: 'Me' });
    expect((s.field('customer_id') as { selected?: unknown }).selected).toBeUndefined();
  });

  it('names «Me» and «Unassigned» before the lookup ever loads, as a link to the inbox applies them', async () => {
    const s = await setup();
    s.filters.filters.value = { assigned: 'me' };
    expect(s.filters.chips.value).toEqual([{ key: 'assigned', label: 'Assigned to: Me' }]);
    expect((s.field('assigned') as { selected?: unknown }).selected).toEqual({ value: 'me', label: 'Me' });
    s.filters.filters.value = { assigned: 'none' };
    expect(s.filters.chips.value).toEqual([{ key: 'assigned', label: 'Assigned to: Unassigned' }]);
  });

  it('names the person and the customer a link brings, whom nobody searched for, in their chips too', async () => {
    const s = await setup({}, (path) => (path === '/api/people/name' ? { id: 'p2', name: 'Marta' } : path === '/api/customer/customers/detail' ? { id: 'k1', name: 'Carmen Ruiz' } : {}));
    s.filters.filters.value = { assigned: 'p2', customer_id: 'k1' };
    await flushPromises();
    expect(s.filters.chips.value.map((chip) => chip.label)).toEqual(['Assigned to: Marta', 'Customer: Carmen Ruiz']);
    expect((s.field('customer_id') as { selected?: unknown }).selected).toEqual({ value: 'k1', label: 'Carmen Ruiz' });
  });

  it('takes one filter off, or all of them', async () => {
    const s = await setup();
    s.filters.filters.value = { status: 'open', unread: 'true' };
    s.filters.remove('status');
    expect(s.filters.filters.value).toEqual({ unread: 'true' });
    s.filters.clear();
    expect(s.filters.filters.value).toEqual({});
  });
});
