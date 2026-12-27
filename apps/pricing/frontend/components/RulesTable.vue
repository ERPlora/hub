<script setup lang="ts">
// Price Lists → «Discount rules» (WORKBOOK «Pantallas · Tarifas»; PRICING-F09 to F12): the live
// `pricing.rule.list` in a server-side DataTable — Name, Code, Type, Value (one column with its unit,
// neither sorted nor filtered, its units differ), Applies to (with the customer
// group), Validity, Priority and Status —, «Search code or name…», column filters behind the funnel (Status
// opens on the active ones), 50 a page by name. Whoever manages gets «+» (New discount rule), Edit,
// Deactivate (asking first), Activate and Delete (asking first). An amount per unit is in the business's currency
// (its country's). A rule opens in its window with an address of its own, which the table keeps.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  StatusPill,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { sayRowChanged } from '../../../../base/frontend/lib/row-changed';
import { useRowActivation } from '../composables/useRowActivation';
import { useLocale, useT } from '../composables/useT';
import { useBusinessMoney } from '../lib/format';
import { DEFAULT_STATUS, statusColumn } from '../lib/status';
import { ruleValueLabel } from '../lib/rules';
import type { RuleType, Status } from '../operations/fields';
import type { RuleListIn, RuleOut, RuleScope } from '../operations/rules';
import PageNotices, { blockingError } from './PageNotices.vue';
import RuleFormModal from './RuleFormModal.vue';

const TYPES: readonly RuleType[] = ['percent', 'fixed', 'buy_x_get_y', 'tiered'];
const SCOPES: readonly RuleScope[] = ['all', 'products', 'services', 'category', 'product', 'service'];

const session = useSession();
const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const canManage = computed(() => session.can('pricing.manage'));

const filters = ref<DataTableFilters>({ status: DEFAULT_STATUS });

const query = computed<Partial<RuleListIn>>(() => {
  const f = filters.value;
  return {
    ...(f.code ? { code: f.code } : {}),
    ...(f.name ? { name: f.name } : {}),
    ...(f.rule_type ? { rule_type: f.rule_type as RuleType } : {}),
    ...(f.applies_to ? { applies_to: f.applies_to as RuleScope } : {}),
    status: (f.status || 'all') as Status,
  };
});
const table = useServerTable<NonNullable<RuleListIn['sort']>, 'split'>({
  operation: 'pricing.rule.list',
  sort: 'name',
  sortForm: 'split',
  maxSearch: 120,
  filters: () => query.value,
});

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  // The default status narrows nothing the person asked for: an empty answer is still «No discount rules.».
  table.restart({ narrowed: Object.entries(now).some(([key, value]) => value && !(key === 'status' && value === DEFAULT_STATUS)) });
}

const { data: result, status, error, refresh } = useLiveList('pricing.rule.list', () => table.query.value, () => table.windows.value);
const blocked = computed(() => blockingError(error.value));

const columns = computed<DataTableColumn<RuleOut>[]>(() => [
  { key: 'name', label: t('pricing.rules.columns.name'), sortable: true, filter: { type: 'text' } },
  { key: 'code', label: t('pricing.rules.columns.code'), sortable: true, priority: 7, filter: { type: 'text' } },
  {
    key: 'rule_type',
    label: t('pricing.rules.columns.type'),
    sortable: true,
    priority: 4,
    format: (_, row) => t(`pricing.rules.type.${row.rule_type}`),
    filter: { type: 'select', options: TYPES.map((value) => ({ value, label: t(`pricing.rules.type.${value}`) })) },
  },
  { key: 'value', label: t('pricing.rules.columns.value'), align: 'right', priority: 1, format: (_, row) => ruleValueLabel(row, t, locale.value, money.value) },
  {
    key: 'applies_to',
    label: t('pricing.rules.columns.appliesTo'),
    priority: 2,
    exportKey: 'applies_to_label',
    format: (_, row) => row.applies_to_label || t('pricing.none'),
    filter: { type: 'select', options: SCOPES.map((value) => ({ value, label: t(`pricing.rules.scope.${value}`) })) },
  },
  { key: 'validity', label: t('pricing.rules.columns.validity'), priority: 5 },
  { key: 'priority', label: t('pricing.rules.columns.priority'), sortable: true, align: 'right', priority: 6, format: (_, row) => String(row.priority) },
  statusColumn<RuleOut>(t('pricing.rules.columns.status'), t),
]);

const activation = useRowActivation('pricing.rule.activate');
const actions = computed<DataTableAction<RuleOut>[]>(() =>
  canManage.value
    ? [
        { id: 'edit', label: t('pricing.rules.actions.edit'), icon: 'create-outline' },
        {
          id: 'deactivate',
          label: t('pricing.rules.actions.deactivate'),
          icon: 'ban-outline',
          color: 'danger',
          hidden: (row: RuleOut) => !row.is_active,
        },
        {
          id: 'activate',
          label: t('pricing.rules.actions.activate'),
          icon: 'arrow-undo-outline',
          color: 'success',
          hidden: (row: RuleOut) => row.is_active,
          loading: activation.busy,
        },
        { id: 'delete', label: t('pricing.rules.actions.delete'), icon: 'trash-outline', color: 'danger', menuOnly: true },
      ]
    : [],
);

// The form, the confirmations and the row actions
type Confirmed = 'deactivate' | 'delete';
const CONFIRMS = [
  { id: 'deactivate', texts: 'deactivateConfirm' },
  { id: 'delete', texts: 'deleteConfirm' },
] as const;
const client = useLiveClient();
/** The rule open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<RuleOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('pricing.rule.get', { id }),
  readError: () => t('pricing.rules.loadError'),
  allowed: () => canManage.value,
});
const confirming = ref<RuleOut | null>(null);
const confirmAction = ref<Confirmed | null>(null);
const commands = { deactivate: useCommand('pricing.rule.deactivate'), delete: useCommand('pricing.rule.delete') };

function ask(action: Confirmed, row: RuleOut): void {
  commands[action].error.value = null;
  confirming.value = row;
  confirmAction.value = action;
}

async function confirm(): Promise<void> {
  const chosen = confirmAction.value;
  const rule = confirming.value;
  if (!rule || !chosen) return;
  try {
    await commands[chosen].run({ id: rule.id });
  } catch {
    return; // The dialog says why.
  }
  confirmAction.value = null;
  if (chosen === 'deactivate') sayRowChanged(rule.name, t('pricing.state.inactive'), t);
}

function onAction({ actionId, row }: { actionId: string; row: RuleOut }): void {
  if (actionId === 'edit') openForm(row);
  if (actionId === 'deactivate' || actionId === 'delete') ask(actionId, row);
  if (actionId === 'activate') void activation.activate(row);
}
</script>

<template>
  <section class="pricing-section page-fill">
    <PageNotices
      testid="pricing-rules"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="pricing-rules"
      :title="$t('pricing.rules.heading')"
      fill
      :table="table"
      server-side
      searchable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('pricing.rules.entity.one'), many: $t('pricing.rules.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' && !blocked ? $t('pricing.rules.loadError') : undefined"
      :addable="canManage"
      :row-clickable="canManage"
      :actions="actions"
      :search-placeholder="$t('pricing.rules.search')"
      :labels="{ add: $t('pricing.rules.new'), loadError: $t('pricing.rules.loadError'), retry: $t('pricing.live.retry') }"
      :columns="columns"
      route-query="rules"
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="openForm"
      @add="create()"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="row.is_active ? 'success' : 'neutral'"
          :label="t(row.is_active ? 'pricing.state.active' : 'pricing.state.inactive')"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="pricing-rules-empty"
          icon="pricetag-outline"
          :heading="table.filtered.value ? $t('pricing.noResults') : $t('pricing.rules.empty')"
          :message="table.filtered.value ? $t('pricing.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <RuleFormModal
      v-if="canManage"
      v-model:open="formOpen"
      :rule="editing"
    />
    <template v-if="canManage">
      <ConfirmDialog
        v-for="dialog in CONFIRMS"
        :key="dialog.id"
        :open="confirmAction === dialog.id"
        :testid="`pricing-rules-${dialog.id}`"
        tone="danger"
        :title="confirming ? t(`pricing.rules.${dialog.texts}.title`, { name: confirming.name }) : ''"
        :message="confirming ? t(`pricing.rules.${dialog.texts}.message`, { name: confirming.name }) : ''"
        :confirm-label="t(`pricing.rules.${dialog.texts}.confirm`)"
        :cancel-label="t('pricing.cancel')"
        :pending="commands[dialog.id].pending.value"
        :error="commands[dialog.id].error.value"
        @update:open="(open: boolean) => { if (!open) confirmAction = null }"
        @confirm="confirm"
        @cancel="confirmAction = null"
      />
    </template>
  </section>
</template>

<style scoped>
/* A `.page-fill` stack (polish.css): the notices keep their height and the table takes the rest of the page. */
.pricing-section {
  gap: 8px;
}
</style>
