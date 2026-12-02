<script setup lang="ts">
// Distribution → «Rules» (TIP-F08, TIP-F09): the live rules of the split, a row per rule (a card on a phone) with how
// it is shared, its pool and its tip-outs. «+» and «Edit» open the rule's window; «Delete» asks first, and what the
// server refuses is said above the list.
import { DataTable, type DataTableAction, type DataTableColumn, EmptyState, useConfirm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { computed, ref, shallowRef } from 'vue';

import ListNotices, { blockingError, type ListRefusal } from '../../../sale/frontend/components/backoffice/ListNotices.vue';
import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { refusal } from '../../../sale/frontend/lib/refusal';
import { poolText, tipOutTexts } from '../lib/split';
import type { RuleOut } from '../operations/split';
import RuleFormModal from './RuleFormModal.vue';

/** A rule is its pool and its tip-outs, too long for a row on a tablet upright: there, cards keep them whole. */
const RULES_AS_CARDS_BELOW = 900;

const t = useT();
const locale = useLocale();
const { confirm } = useConfirm();

const { data, status, error, refresh } = useLive('tip.policy.get', {});
const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (status.value === 'error' ? error.value?.message : undefined));
const rules = computed(() => data.value?.rules ?? []);

const columns = computed<DataTableColumn<RuleOut>[]>(() => [
  { key: 'name', label: t('tip.split.rules.columns.name'), priority: 'high' },
  { key: 'split_by', label: t('tip.split.rules.columns.splitBy'), format: (_, row) => t(`tip.split.rules.splitBy.${row.split_by}`) },
  { key: 'roles', label: t('tip.split.rules.columns.pool'), format: (_, row) => poolText(row, locale.value) },
  {
    key: 'tip_outs',
    label: t('tip.split.rules.columns.tipOuts'),
    format: (_, row) => tipOutTexts(row, t, locale.value).join('; ') || '—',
  },
]);

const removal = useCommand('tip.rule.delete');
const removing = ref<string | null>(null);
const refused = ref<ListRefusal | null>(null);

const actions = computed<DataTableAction<RuleOut>[]>(() => [
  { id: 'edit', label: t('tip.split.rules.edit'), icon: 'ion:create-outline' },
  {
    id: 'delete',
    label: t('tip.split.rules.delete'),
    icon: 'ion:trash-outline',
    color: 'danger',
    loading: (row) => removing.value === row.id,
  },
]);

const formOpen = ref(false);
const editing = shallowRef<RuleOut | null>(null);

function edit(rule: RuleOut | null): void {
  refused.value = null;
  editing.value = rule;
  formOpen.value = true;
}

async function remove(rule: RuleOut): Promise<void> {
  refused.value = null;
  const yes = await confirm({
    title: t('tip.split.rules.deleteTitle'),
    message: t('tip.split.rules.deleteMessage', { name: rule.name }),
    confirmLabel: t('tip.split.rules.delete'),
    cancelLabel: t('tip.split.rules.deleteCancel'),
    confirmIcon: 'ion:trash-outline',
    tone: 'danger',
  });
  if (!yes) return;
  removing.value = rule.id;
  try {
    await removal.run({ id: rule.id });
  } catch {
    refused.value = { heading: t('tip.split.rules.deleteFailed'), message: refusal(removal.error.value, '')?.message };
  } finally {
    removing.value = null;
  }
}

function onAction({ actionId, row }: { actionId: string; row: RuleOut }): void {
  if (actionId === 'edit') edit(row);
  else if (actionId === 'delete') void remove(row);
}
</script>

<template>
  <ListNotices
    testid="tip-split-rules"
    :status="status"
    :error="error"
    :refused="refused"
  />
  <DataTable
    v-if="!blocked"
    testid="tip-split-rules"
    fill
    :rows="rules"
    row-key="id"
    :page-size="100"
    :page-size-chooser="false"
    :views="['table', 'cards']"
    :card-breakpoint="RULES_AS_CARDS_BELOW"
    card-title-column="name"
    :card-icon="() => 'people-outline'"
    :entity-label="{ one: $t('tip.split.rules.entity.one'), many: $t('tip.split.rules.entity.many') }"
    :loading="status === 'loading'"
    :error="tableError"
    addable
    :actions="actions"
    :labels="{ add: $t('tip.split.rules.add'), loading: $t('tip.split.rules.loading'), loadError: $t('tip.split.rules.loadError'), retry: $t('sale.live.retry') }"
    :columns="columns"
    @add="edit(null)"
    @action="onAction"
    @retry="refresh()"
  >
    <template #empty>
      <EmptyState
        data-testid="tip-split-rules-empty"
        icon="people-outline"
        :heading="$t('tip.split.noRules')"
        :message="$t('tip.split.rules.emptyMessage')"
      />
    </template>
  </DataTable>
  <RuleFormModal
    v-model:open="formOpen"
    :rule="editing"
  />
</template>
