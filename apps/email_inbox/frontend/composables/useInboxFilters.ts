// The inbox's filters, as the list's DataTable paints them (its panel, its sheet on a phone with «Apply»): «Status»,
// «Assigned to» (Me, Unassigned, or a person who sees the account: of the chosen account, or of each of the person's,
// or the whole team for whoever configures), «Unread», «Customer» (Customers' own search), «Waiting for a reply» and
// «Received since» (a day). What they ask the server, and each applied filter named for its chip.
import type { DataTableFilterField, DataTableFilterOption, DataTableFilters } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type Ref, ref } from 'vue';

import { formatDay, isoDay } from '../../../../base/frontend/lib/home-dates';
import { useSearchedFilter } from '../../../../base/frontend/lib/searched-filter';
import type { ConversationListIn, ConversationOut, EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';
import type { InboxFilters } from './useInboxList';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';

const STATUSES: readonly ConversationOut['status'][] = ['open', 'pending', 'closed'];
const VIEWS: readonly NonNullable<ConversationListIn['view']>[] = ['important', 'other'];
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
  if (applied.status) query.status = applied.status as ConversationOut['status'];
  if (applied.assigned) query.assigned = applied.assigned;
  if (applied.customer_id) query.customer_id = applied.customer_id;
  if (applied.received_since) query.received_since = applied.received_since;
  if (applied.unread) query.unread = applied.unread === 'true';
  if (applied.awaiting_reply) query.awaiting_reply = applied.awaiting_reply === 'true';
  return query;
}

function usePeople(accountId: () => string, accounts: () => readonly EmailAccountOut[]) {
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
function useChips(filters: Ref<DataTableFilters>, nameOf: (key: string) => string | undefined) {
  const t = useT();
  const locale = useLocale();

  function valueOf(key: string, value: string): string {
    if (key === 'status') return t(`email_inbox.status.${value}`);
    if (key === 'received_since') {
      const day = isoDay(value);
      return day ? formatDay(day, 'date', locale.value) : value;
    }
    if (key === 'unread' || key === 'awaiting_reply') return value === 'true' ? '' : t('email_inbox.inbox.filters.no');
    return nameOf(key) ?? value;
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
function useScreenFilters(accounts: () => readonly EmailAccountOut[]) {
  const t = useT();
  return computed<DataTableFilterField[]>(() => [
    { key: 'account_id', type: 'select', label: t('email_inbox.accounts.label'), options: accounts().map(({ id, address }) => ({ value: id, label: address })) },
    { key: 'view', type: 'select', label: t('email_inbox.views.label'), options: VIEWS.map((value) => ({ value, label: t(`email_inbox.views.${value}`) })) },
  ]);
}

export function useInboxFilters(accountId: () => string, accounts: () => readonly EmailAccountOut[]) {
  const t = useT();
  const client = useLiveClient();
  const filters = ref<DataTableFilters>({});
  const people = usePeople(accountId, accounts);
  const fixed = computed<DataTableFilterOption[]>(() => [
    { value: 'me', label: t('email_inbox.inbox.filters.me') },
    { value: 'none', label: t('email_inbox.inbox.filters.none') },
  ]);

  const byAssignee = useSearchedFilter({
    value: () => filters.value.assigned,
    search: async (search) => {
      const offered = fixed.value.filter((option) => !search || option.label.toLowerCase().includes(search.toLowerCase()));
      return [...offered, ...(await people(search))];
    },
    nameOf: (value) => fixed.value.find((option) => option.value === value)?.label ?? client.api.call('base.hub_user.get', { id: value }).then((person) => person.name),
  });
  const byCustomer = useSearchedFilter({
    value: () => filters.value.customer_id,
    search: async (search) => {
      const page = await client.api.call('customer.customer.list', { ...(search ? { search } : {}), limit: LOOKUP_ROWS });
      return page.rows.map((row) => ({ value: row.id, label: row.name }));
    },
    nameOf: async (id) => (await client.api.call('customer.customer.detail', { id })).name,
  });

  const fields = computed<DataTableFilterField[]>(() => [
    { key: 'status', type: 'select', label: t(LABELS.status), options: STATUSES.map((value) => ({ value, label: t(`email_inbox.status.${value}`) })) },
    { ...byAssignee.value, type: 'lookup', key: 'assigned', label: t(LABELS.assigned) },
    { key: 'unread', type: 'boolean', label: t(LABELS.unread) },
    { ...byCustomer.value, type: 'lookup', key: 'customer_id', label: t(LABELS.customer_id) },
    { key: 'awaiting_reply', type: 'boolean', label: t(LABELS.awaiting_reply) },
    { key: 'received_since', type: 'date', label: t(LABELS.received_since) },
  ]);

  const screenFilters = useScreenFilters(accounts);
  const chips = useChips(filters, (key) => (key === 'assigned' ? byAssignee : byCustomer).value.selected?.label);

  function remove(key: string): void {
    const rest = { ...filters.value };
    delete rest[key];
    filters.value = rest;
  }

  return { filters, fields, screenFilters, query: computed(() => toQuery(filters.value)), chips, remove, clear: () => (filters.value = {}) };
}
