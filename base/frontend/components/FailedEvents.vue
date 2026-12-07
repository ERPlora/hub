<script setup lang="ts">
// System › Failed events: the events between apps that the relay gave up on, the most recent first, in a server-side
// table. The list is read again whenever the relay gives one up or one is resent or discarded, so the bell and this
// list never disagree. A failed read is never shown as «All in order», because a lost event may be fiscal.
import { ConfirmDialog, DataTable, type DataTableAction, type DataTableColumn, EmptyState, useConfirm } from '@erplora/ui/components';
import { type ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonTextarea } from '@ionic/vue';
import { computed, ref } from 'vue';

import { stepBackWhenEmptied } from '../lib/emptied-page';
import { useBaseI18n } from '../lib/i18n';
import { failureKey } from '../lib/system';
import { useUnsavedFormOnOpen } from '../lib/unsaved-changes';
import type { FailedEvent } from '../operations/failed_events';

/** The most rows one page of `base.failed_event.list` holds: past it a phone pages too. */
const PAGE_MAX = 100;

const { t, locale } = useBaseI18n();
const { confirm } = useConfirm();

const page = ref(0);
const pageSize = ref(50);
/** Pages the live window holds from `page` on: 1 on a desk; each end of a phone's scroll adds one. */
const windowPages = ref(1);

function goToPage(n: number): void {
  page.value = n;
  windowPages.value = 1;
}

function setPageSize(size: number): void {
  pageSize.value = size;
  goToPage(0);
}

const { data, status, refresh } = useLive('base.failed_event.list', () => ({
  limit: Math.min(pageSize.value * windowPages.value, PAGE_MAX),
  offset: page.value * pageSize.value,
}));
stepBackWhenEmptied(
  computed(() => (data.value ? { rows: data.value.items, total: data.value.total, offset: page.value * pageSize.value } : undefined)),
  pageSize,
  goToPage,
);
const retry = useCommand('base.failed_event.retry');
const retryAll = useCommand('base.failed_event.retry_all');
const discard = useCommand('base.failed_event.discard');

const items = computed<FailedEvent[]>(() => data.value?.items ?? []);
const total = computed(() => data.value?.total ?? 0);
const failed = computed(() => status.value === 'error' && data.value === undefined);
const loading = computed(() => data.value === undefined && !failed.value);

const columns = computed<DataTableColumn<FailedEvent>[]>(() => [
  { key: 'occurred_at', label: t('base.system.failed.columns.when'), format: (_, row) => when(row.occurred_at) },
  { key: 'label', label: t('base.system.failed.columns.event'), priority: 1, cell: 'event' },
  {
    key: 'route',
    label: t('base.system.failed.columns.apps'),
    priority: 2,
    format: (_, row) => t('base.system.failed.route', { source: row.source_app_name, target: row.target_app_name }),
  },
  { key: 'attempts', label: t('base.system.failed.columns.attempts'), priority: 3, align: 'right' },
  { key: 'last_error', label: t('base.system.failed.columns.lastError'), priority: 4, cell: 'lastError' },
  { key: 'name', label: t('base.system.failed.columns.name'), priority: 5, cell: 'name' },
]);

const actions = computed<DataTableAction<FailedEvent>[]>(() => [
  {
    id: 'retry',
    label: t('base.system.failed.retry'),
    icon: 'refresh-outline',
    color: 'primary',
    hidden: (row) => !row.retryable,
    loading: (row) => resending.value === row.id,
  },
  { id: 'discard', label: t('base.system.failed.discard'), icon: 'trash-outline', color: 'danger' },
]);

function onAction({ actionId, row }: { actionId: string; row: FailedEvent }): void {
  if (actionId === 'retry') void resend(row);
  if (actionId === 'discard') askDiscard(row);
}
/** The row being resent: only its button waits. */
const resending = ref<string | null>(null);
const discarding = ref<FailedEvent | null>(null);
const discardOpen = ref(false);
const reason = ref('');
// A typed reason is unsaved: Android's Back asks before dropping it (hub#1046, BASE-F05).
const canDismiss = useUnsavedFormOnOpen('failed-event-discard-dialog', reason, discardOpen);

const when = (iso: string) =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

function why(error: unknown): string {
  return t(failureKey((error as ApiError | undefined)?.code));
}

async function resend(item: FailedEvent): Promise<void> {
  resending.value = item.id;
  try {
    await retry.run({ id: item.id });
    toastSuccess(t('base.system.failed.retried'));
  } catch (error) {
    toastError(t('base.system.failed.retryFailed', { reason: why(error) }));
  } finally {
    resending.value = null;
  }
}

async function resendAll(): Promise<void> {
  const yes = await confirm({
    title: t('base.system.failed.retryAllConfirm.title'),
    message: t('base.system.failed.retryAllConfirm.message'),
    confirmLabel: t('base.system.failed.retryAll'),
    cancelLabel: t('base.system.failed.discardConfirm.cancel'),
    tone: 'primary',
  });
  if (!yes) return;
  try {
    const { count } = await retryAll.run({});
    toastSuccess(
      count ? t('base.system.failed.retriedAll', { count }) : t('base.system.failed.nothingToRetry'),
    );
  } catch (error) {
    toastError(t('base.system.failed.retryFailed', { reason: why(error) }));
  }
}

function askDiscard(item: FailedEvent): void {
  discarding.value = item;
  reason.value = '';
  discard.error.value = null;
  discardOpen.value = true;
}

async function confirmDiscard(): Promise<void> {
  const item = discarding.value;
  if (!item) return;
  try {
    await discard.run({ id: item.id, reason: reason.value.trim() });
    discardOpen.value = false;
    toastSuccess(t('base.system.failed.discarded'));
  } catch (error) {
    discardOpen.value = false;
    toastError(t('base.system.failed.discardFailed', { reason: why(error) }));
  }
}
</script>

<template>
  <section class="failed-events">
    <header class="failed-events-head">
      <h2>{{ t('base.system.failed.heading') }}</h2>
      <ion-button
        v-if="items.length"
        size="small"
        fill="outline"
        data-testid="failed-events-retry-all"
        :disabled="retryAll.pending.value"
        @click="resendAll()"
      >
        {{ t('base.system.failed.retryAll') }}
      </ion-button>
    </header>
    <DataTable
      testid="failed-events"
      server-side
      :rows="items"
      :total="total"
      :page="page"
      :page-size="pageSize"
      :max-window="PAGE_MAX"
      :entity-label="{ one: t('base.system.failed.entity.one'), many: t('base.system.failed.entity.many') }"
      :loading="loading"
      :error="failed ? t('base.system.failed.errorBody') : undefined"
      :actions="actions"
      :labels="{ loadError: t('base.system.error.heading'), retry: t('base.system.retry') }"
      :columns="columns"
      @page-change="goToPage"
      @load-more="windowPages += 1"
      @page-size-change="setPageSize"
      @action="onAction"
      @retry="refresh()"
    >
      <template #event="{ row }">
        <span class="failed-event-event">
          <span data-testid="failed-event-label">{{ row.label }}</span>
          <span
            v-if="!row.retryable"
            class="failed-event-stuck"
            data-testid="failed-event-not-retryable"
          >{{ t('base.system.failed.notRetryable', { app: row.target_app_name }) }}</span>
        </span>
      </template>
      <template #lastError="{ row }">
        <span class="failed-event-error">{{ row.last_error }}</span>
      </template>
      <template #name="{ row }">
        <code
          class="failed-event-name"
          data-testid="failed-event-name"
        >{{ row.name }}</code>
      </template>
      <template #empty>
        <EmptyState
          icon="ion:checkmark-circle-outline"
          data-testid="failed-events-empty"
          :heading="t('base.system.failed.empty.heading')"
          :message="t('base.system.failed.empty.body')"
        />
      </template>
    </DataTable>
    <ConfirmDialog
      v-model:open="discardOpen"
      :can-dismiss="canDismiss"
      testid="failed-event-discard-dialog"
      tone="danger"
      :title="t('base.system.failed.discardConfirm.title')"
      :confirm-label="t('base.system.failed.discardConfirm.confirm')"
      :cancel-label="t('base.system.failed.discardConfirm.cancel')"
      :pending="discard.pending.value"
      @confirm="confirmDiscard()"
      @cancel="discardOpen = false"
    >
      <p class="ep-confirm-dialog__text">
        {{
          discarding
            ? t('base.system.failed.discardConfirm.message', { event: discarding.label, app: discarding.target_app_name })
            : ''
        }}
      </p>
      <p class="failed-event-stuck">
        {{ t('base.system.failed.discardConfirm.consequence') }}
      </p>
      <ion-textarea
        data-testid="failed-event-discard-reason"
        :value="reason"
        :label="t('base.system.failed.discardConfirm.reason')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :auto-grow="true"
        :maxlength="500"
        @ion-input="reason = $event.detail.value ?? ''"
      />
    </ConfirmDialog>
  </section>
</template>


<style scoped>
.failed-events {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.failed-events-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.failed-events-head h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
}

.failed-event-event {
  display: grid;
  gap: 4px;
}

.failed-event-name {
  color: var(--ion-color-medium-shade, #555);
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}

.failed-event-stuck {
  font-size: 0.875rem;
  color: var(--ion-color-warning-shade, #8a6d00);
}

.failed-event-error {
  font-size: 0.8125rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
