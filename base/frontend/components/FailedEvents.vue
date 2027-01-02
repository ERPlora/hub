<script setup lang="ts">
// System › Failed events: the events between apps that the relay gave up on, the most recent first, in a server-side
// table. The list is read again whenever the relay gives one up or one is resent or discarded, so the bell and this
// list never disagree. A failed read is never shown as «All in order», because a lost event may be fiscal.
import { ConfirmDialog, DataTable, type DataTableAction, type DataTableColumn, EmptyState, formatDateTime, liveListOf, useConfirm, useTablePages } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonTextarea } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { listLink } from '../lib/list-link';
import { failureKey } from '../lib/system';
import { useUnsavedFormOnOpen } from '../lib/unsaved-changes';
import type { FailedEventOut } from '../../../frontend/generated/operation-types/base';
import { useBusinessZone } from '../lib/zone';
import { readFailed } from '../../../base/frontend/lib/live-read';

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();
const { confirm } = useConfirm();

const list = useTablePages();
const tableLink = listLink('base.failed_event.list', () => ({}));
const { data, status, error: readError, refresh } = liveListOf('items')('base.failed_event.list', () => ({}), () => list.windows.value);
const retry = useCommand('base.failed_event.retry');
const retryAll = useCommand('base.failed_event.retry_all');
const discard = useCommand('base.failed_event.discard');

const items = computed<FailedEventOut[]>(() => data.value?.items ?? []);
const total = computed(() => data.value?.total ?? 0);
const failed = computed(() => readFailed(status.value, readError.value, data.value !== undefined) && data.value === undefined);
const loading = computed(() => data.value === undefined && !failed.value);

const columns = computed<DataTableColumn<FailedEventOut>[]>(() => [
  { key: 'occurred_at', label: t('base.system.failed.columns.when'), format: (_, row) => when(row.occurred_at) },
  { key: 'label', label: t('base.system.failed.columns.event'), priority: 1, cell: 'event' },
  { key: 'route', label: t('base.system.failed.columns.apps'), priority: 2, minWidth: '9rem' },
  { key: 'attempts', label: t('base.system.failed.columns.attempts'), priority: 3, align: 'right' },
  { key: 'last_error', label: t('base.system.failed.columns.lastError'), priority: 4, minWidth: '12rem' },
  { key: 'name', label: t('base.system.failed.columns.name'), priority: 5, cell: 'name' },
  // The event's cell says when it cannot be resent and which app has to be turned on: the file, in two columns.
  { key: 'retryable', label: t('base.system.failed.columns.resendable'), exportOnly: true },
  { key: 'target_app_name', label: t('base.system.failed.columns.app'), exportOnly: true },
]);

const actions = computed<DataTableAction<FailedEventOut>[]>(() => [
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

function onAction({ actionId, row }: { actionId: string; row: FailedEventOut }): void {
  if (actionId === 'retry') void resend(row);
  if (actionId === 'discard') askDiscard(row);
}
/** The row being resent: only its button waits. */
const resending = ref<string | null>(null);
const discarding = ref<FailedEventOut | null>(null);
const discardOpen = ref(false);
const reason = ref('');
// A typed reason is unsaved: Android's Back asks before dropping it (hub#1046, BASE-F05).
const canDismiss = useUnsavedFormOnOpen('failed-event-discard-dialog', reason, discardOpen);

const when = (iso: string) =>
  formatDateTime(iso, locale.value, { timeZone: zone.value });

function why(error: unknown): string {
  return t(failureKey((error as ApiError | undefined)?.code));
}

async function resend(item: FailedEventOut): Promise<void> {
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

function askDiscard(item: FailedEventOut): void {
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
    <header
      v-if="items.length"
      class="failed-events-head"
    >
      <ion-button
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
      :title="t('base.system.failed.heading')"
      server-side
      :table="tableLink"
      :rows="items"
      :total="total"
      :page="list.page.value"
      :page-size="list.pageSize.value"
      :entity-label="{ one: t('base.system.failed.entity.one'), many: t('base.system.failed.entity.many') }"
      :loading="loading"
      :error="failed ? t('base.system.failed.errorBody') : undefined"
      :actions="actions"
      :labels="{ loadError: t('base.system.error.heading'), retry: t('base.system.retry') }"
      :columns="columns"
      route-query="failed"
      @page-change="list.goToPage"
      @load-more="list.loadMore"
      @page-size-change="list.setPageSize"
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
  justify-content: flex-end;
}

.failed-event-event {
  display: grid;
  gap: 4px;
}

.failed-event-name {
  color: var(--ion-color-medium-shade, #555);
  font-size: 0.75rem;
}

.failed-event-stuck {
  font-size: 0.875rem;
  color: var(--ep-warning-text);
}
</style>
