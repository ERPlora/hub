<script setup lang="ts">
// System › Logs: the last events between the hub's apps, never their content; the error itself stays in Failed events.
// The list re-runs when a failed event appears, is resent or discarded; other new events show when the tab opens again.
import { DataTable, type DataTableColumn, formatDateTime, StatusPill, type StatusPillTone } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import ReconnectingNotice from './ReconnectingNotice.vue';
import { browserListQuery } from '../lib/browser-list-query';
import { useBaseI18n } from '../lib/i18n';
import type { EventLogEntryOut } from '../../../frontend/generated/operation-types/base';
import { useBusinessZone } from '../lib/zone';
import { readFailed } from '../lib/live-read';

const LEVELS = ['info', 'warning', 'error'] as const;
const TONE: Record<EventLogEntryOut['level'], StatusPillTone> = { info: 'neutral', warning: 'warning', error: 'danger' };

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();

const { data, status, error: readError, refresh } = useLive('base.event.list', {});
/** What the table's «Download» and «Analyze» read: the log with the level and the search on screen. */
const list = browserListQuery('base.event.list');

const rows = computed<EventLogEntryOut[]>(() => data.value?.entries ?? []);
const failed = computed(() => readFailed(status.value, readError.value, data.value !== undefined) && data.value === undefined);

const when = (iso: string) =>
  formatDateTime(iso, locale.value, { timeZone: zone.value });

const columns = computed<DataTableColumn<EventLogEntryOut>[]>(() => [
  { key: 'at', label: t('base.system.log.columns.at'), format: (_, row) => when(row.at), minWidth: '10rem' },
  {
    key: 'level',
    label: t('base.system.log.columns.level'),
    cell: 'level',
    // «Información», the longest level, in its pill.
    minWidth: '6.5rem',
    sortValue: (row) => LEVELS.indexOf(row.level),
    filter: { type: 'select', options: LEVELS.map((value) => ({ value, label: t(`base.system.log.levels.${value}`) })) },
  },
  { key: 'event', label: t('base.system.log.columns.event'), cell: 'event', minWidth: '14rem', sortable: false, exportKey: 'label' },
  // What the event's cell paints under its words, each in a column of its own of the file.
  { key: 'app_name', label: t('base.system.log.columns.app'), exportOnly: true },
  { key: 'detail', label: t('base.system.log.columns.detail'), exportOnly: true },
  { key: 'name', label: t('base.system.log.columns.name'), exportOnly: true },
]);
</script>

<template>
  <section class="system-log">
    <ReconnectingNotice :status="status" />
    <DataTable
      testid="system-log"
      :title="t('base.system.log.heading')"
      :columns="columns"
      :rows="rows"
      :page-size="20"
      :page-size-options="[]"
      :search-keys="['label', 'name', 'app_name', 'detail']"
      :search-placeholder="t('base.system.log.search')"
      :empty-message="t('base.system.log.empty')"
      :loading="data === undefined && !failed"
      :error="failed ? t('base.system.log.error') : undefined"
      :table="list"
      route-query
      @update:search="list.searched"
      @update:filters="list.filtered"
      @retry="refresh()"
    >
      <template #level="{ row }">
        <StatusPill
          data-testid="system-log-level"
          size="sm"
          :tone="TONE[(row as EventLogEntryOut).level]"
          :label="t(`base.system.log.levels.${(row as EventLogEntryOut).level}`)"
        />
      </template>
      <template #event="{ row }">
        <div class="system-log-event">
          <span>
            <span data-testid="system-log-label">{{ (row as EventLogEntryOut).label }}</span>
            · {{ (row as EventLogEntryOut).app_name }}
          </span>
          <span class="system-log-detail">{{ (row as EventLogEntryOut).detail }}</span>
          <code
            class="system-log-name"
            data-testid="system-log-name"
          >{{ (row as EventLogEntryOut).name }}</code>
        </div>
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.system-log {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.system-log-event {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.system-log-detail,
.system-log-name {
  color: var(--ion-color-medium-shade, #555);
  font-size: 0.875rem;
}

.system-log-name {
  font-size: 0.75rem;
}
</style>
