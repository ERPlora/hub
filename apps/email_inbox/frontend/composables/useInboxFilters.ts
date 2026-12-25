// The inbox's filters, as the list's DataTable paints them (its panel, its sheet on a phone with «Apply»): «Status»,
// «Assigned to» (Me, Unassigned, or a person who sees the account: of the chosen account, or of each of the person's,
// or the whole team for whoever configures), «Unread», «Customer» (Customers' own search), «Waiting for a reply» and
// «Received since» (a day). What they ask the server, and each applied filter named for its chip.
import type { DataTableFilterField, DataTableFilterOption, DataTableFilters } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, reactive, type Ref, ref } from 'vue';

import { formatDay, isoDay } from '../../../../base/frontend/lib/home-dates';
import type { AccountOut } from '../operations/accounts';
import type { ConversationStatus, ViewName } from '../operations/conversations';
import type { InboxFilters } from './useInboxList';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';

const STATUSES: readonly ConversationStatus[] = ['open', 'pending', 'closed'];
const VIEWS: readonly ViewName[] = ['important', 'other'];
const LOOKUP_ROWS = 20;
const LABELS: Record<string, string> = {
  status: 'email_inbox.inbox.filters.status',
  assigned: 'email_inbox.inbox.filters.assigned',
  unread: 'email_inbox.inbox.filters.unread',
  customer_id: 'email_inbox.inbox.filters.customer',
  awaiting_reply: 'email_inbox.inbox.filters.awaitingReply',
  received_since: 'email_inbox.inbox.filters.receivedSince',
};

function toQuery(applied: DataTableFilters): InboxFilters {
  const query: InboxFilters = {};
  if (applied.status) query.status = applied.status as ConversationStatus;
  if (applied.assigned) query.assigned = applied.assigned;
  if (applied.customer_id) query.customer_id = applied.customer_id;
  if (applied.received_since) query.received_since = applied.received_since;
  if (applied.unread) query.unread = applied.unread === 'true';
  if (applied.awaiting_reply) query.awaiting_reply = applied.awaiting_reply === 'true';
  return query;
}

function usePeople(accountId: () => string, accounts: () => readonly AccountOut[]) {
  const client = useLiveClient();
  const session = useSession();
  return async (search: string): Promise<DataTableFilterOption[]> => {
    const ask = (account_id?: string) =>
      client.api.call('email_inbox.agent.list', { ...(account_id ? { account_id } : {}), ...(search ? { search } : {}), limit: LOOKUP_ROWS });
    const chosen = accountId();
    const pages = chosen ? [ask(chosen)] : session.can('email_inbox.configure') ? [ask()] : accounts().map((row) => ask(row.id));
    const people = new Map<string, string>();
    for (const page of await Promise.all(pages)) for (const person of page.rows) people.set(person.id, person.name);
    return [...people].map(([value, label]) => ({ value, label }));
  };
}

/** Each applied filter named for its chip: «Status: Open», «Unread», «Assigned to: Marta». */
function useChips(filters: Ref<DataTableFilters>, names: Ref<Readonly<Record<string, string>>>) {
  const t = useT();
  const locale = useLocale();

  function valueOf(key: string, value: string): string {
    if (key === 'status') return t(`email_inbox.status.${value}`);
    if (key === 'received_since') {
      const day = isoDay(value);
      return day ? formatDay(day, 'date', locale.value) : value;
    }
    if (key === 'unread' || key === 'awaiting_reply') return value === 'true' ? '' : t('email_inbox.inbox.filters.no');
    return names.value[value] ?? value;
  }

  return computed(() =>
    Object.entries(filters.value)
      .filter(([key, value]) => value !== '' && key in LABELS)
      .map(([key, value]) => {
        const said = valueOf(key, value);
        return { key, label: said ? `${t(LABELS[key])}: ${said}` : t(LABELS[key]) };
      }),
  );
}

/** What the list is of, picked outside its table: the account, by its address, and the view. */
function useScreenFilters(accounts: () => readonly AccountOut[]) {
  const t = useT();
  return computed<DataTableFilterField[]>(() => [
    { key: 'account_id', type: 'select', label: t('email_inbox.accounts.label'), options: accounts().map(({ id, address }) => ({ value: id, label: address })) },
    { key: 'view', type: 'select', label: t('email_inbox.views.label'), options: VIEWS.map((value) => ({ value, label: t(`email_inbox.views.${value}`) })) },
  ]);
}

export function useInboxFilters(accountId: () => string, accounts: () => readonly AccountOut[]) {
  const t = useT();
  const client = useLiveClient();
  const filters = ref<DataTableFilters>({});
  /** The names of what was picked in a lookup, for its chip; «Me» and «Unassigned» are known before any lookup, since a
   * link to the inbox (the bell's «Assigned to: Me») applies them from the address. */
  const named = reactive<Record<string, string>>({});
  const people = usePeople(accountId, accounts);
  const fixed = computed<DataTableFilterOption[]>(() => [
    { value: 'me', label: t('email_inbox.inbox.filters.me') },
    { value: 'none', label: t('email_inbox.inbox.filters.none') },
  ]);
  const names = computed<Record<string, string>>(() => ({ ...Object.fromEntries(fixed.value.map((o) => [o.value, o.label])), ...named }));

  function remember(options: DataTableFilterOption[]): DataTableFilterOption[] {
    for (const option of options) named[option.value] = option.label;
    return options;
  }

  async function assignees(search: string): Promise<DataTableFilterOption[]> {
    const offered = fixed.value.filter((option) => !search || option.label.toLowerCase().includes(search.toLowerCase()));
    return remember([...offered, ...(await people(search))]);
  }

  async function customers(search: string): Promise<DataTableFilterOption[]> {
    const page = await client.api.call('customer.customer.list', { ...(search ? { search } : {}), limit: LOOKUP_ROWS });
    return remember(page.rows.map((row) => ({ value: row.id, label: row.name })));
  }

  /** What was picked in the lookup `key`, by its name: what the heading of a downloaded list says. */
  function picked(key: string): { selected?: DataTableFilterOption } {
    const value = filters.value[key];
    const label = value ? names.value[value] : undefined;
    return value && label ? { selected: { value, label } } : {};
  }

  const fields = computed<DataTableFilterField[]>(() => [
    { key: 'status', type: 'select', label: t(LABELS.status), options: STATUSES.map((value) => ({ value, label: t(`email_inbox.status.${value}`) })) },
    { key: 'assigned', type: 'lookup', label: t(LABELS.assigned), load: assignees, ...picked('assigned') },
    { key: 'unread', type: 'boolean', label: t(LABELS.unread) },
    { key: 'customer_id', type: 'lookup', label: t(LABELS.customer_id), load: customers, ...picked('customer_id') },
    { key: 'awaiting_reply', type: 'boolean', label: t(LABELS.awaiting_reply) },
    { key: 'received_since', type: 'date', label: t(LABELS.received_since) },
  ]);

  const screenFilters = useScreenFilters(accounts);
  const chips = useChips(filters, names);

  function remove(key: string): void {
    const rest = { ...filters.value };
    delete rest[key];
    filters.value = rest;
  }

  return { filters, fields, screenFilters, query: computed(() => toQuery(filters.value)), chips, remove, clear: () => (filters.value = {}) };
}
