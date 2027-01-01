<script setup lang="ts">
// Tips → Report (TIP-F13): the team's tips of the period — «Today» to begin with, «7 days» or «30 days» — live
// (`tip.report.get`), by person or by working day clocked in Time clock: the period's figures above, and a line per
// person or per working day with how many and how much by card, in cash and other ways. «To pay» is what is owed to the
// team as of today (`tip.payout.due`), with no period, and «Pay» on each person owed something (TIP-F12). «Export» saves
// the lines on screen as CSV.
import { DataTable, type DataTableAction, type DataTableColumn, EmptyState, StatCard } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import ListNotices, { blockingError } from '../../../sale/frontend/components/backoffice/ListNotices.vue';
import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { formatMoney } from '../../../sale/frontend/lib/format';
import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { saveCsv } from '../../../../base/frontend/lib/download';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import PayoutModal from '../components/PayoutModal.vue';
import PeriodSelect from '../components/PeriodSelect.vue';
import TipFigures from '../components/TipFigures.vue';
import { usePeriod } from '../composables/usePeriod';
import { dueCsv, dueFilename, lineName, REPORT_VIEWS, type ReportView, reportCsv, reportFilename, shiftText } from '../lib/report';
import type { PendingRowOut, ReportIn, ReportOut, ReportRowOut } from '../../../../frontend/generated/operation-types/tip';
import { readFailed } from '../../../../base/frontend/lib/live-read';

type Line = ReportRowOut & { key: string };
type DueLine = PendingRowOut & { key: string };
type Row = Line | DueLine;
type Amount = 'card' | 'cash' | 'other' | 'total';

const tabs = useAppTabs('tip');
const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const zone = useBusinessZone();

const { period, bounds, today, pick } = usePeriod();
const view = useAddressChoice('by', REPORT_VIEWS);
/** The report's own view: «To pay» keeps the last one, which it comes back to. */
const by = shallowRef<ReportOut['by']>(view.value === 'due' ? 'person' : view.value);
watch(view, (next) => {
  if (next !== 'due') by.value = next;
});
function pickView(value: unknown): void {
  if (REPORT_VIEWS.includes(value as ReportView)) view.value = value as ReportView;
}
const owing = computed(() => view.value === 'due');

const params = computed<ReportIn>(() => ({ by: by.value, ...bounds.value }));
const { data, status, pending, error, refresh } = useLive('tip.report.get', params);
const due = useLive('tip.payout.due', {});
const blocked = computed(() => blockingError(error.value));
const onScreen = computed(() => (owing.value ? due : { data, status, pending, error, refresh }));
const tableError = computed(() => (readFailed(onScreen.value.status.value, onScreen.value.error.value, onScreen.value.data.value !== undefined)
    ? onScreen.value.error.value?.message
    : undefined));

/** The view of the report on screen, which may lag behind the one just picked until the server answers. */
const shown = computed<ReportOut['by']>(() => data.value?.by ?? by.value);
const noShifts = computed(() => data.value?.by === 'shift' && !data.value.shifts_available);
const lines = computed<Line[]>(() => (data.value?.rows ?? []).map((row) => ({ ...row, key: row.shift_id ?? row.member_id ?? 'nobody' })));

const amount = (key: Amount): DataTableColumn<Line> => ({
  key,
  label: t(`tip.report.columns.${key}`),
  align: 'right',
  format: (_, row) => formatMoney(row[key], locale.value, money.value),
});

const inMoney = (cents: number): string => formatMoney(cents, locale.value, money.value);
const duePending = computed(() => (due.data.value ? inMoney(due.data.value.pending) : null));
const dueLines = computed<DueLine[]>(() => (due.data.value?.rows ?? []).map((row) => ({ ...row, key: row.member_id })));
const dueColumns = computed<DataTableColumn<DueLine>[]>(() => [
  { key: 'member_name', label: t('tip.report.columns.person') },
  { key: 'paid', label: t('tip.report.due.columns.paid'), align: 'right', priority: 3, format: (_, row) => inMoney(row.paid) },
  { key: 'pending', label: t('tip.report.due.columns.pending'), align: 'right', priority: 2, format: (_, row) => inMoney(row.pending) },
]);

const columns = computed<DataTableColumn<Line>[]>(() => [
  { key: 'member_name', label: t('tip.report.columns.person'), format: (_, row) => lineName(row, shown.value, t) },
  ...(shown.value === 'shift'
    ? [{ key: 'clock_in_at', label: t('tip.report.columns.shift'), priority: 4, format: (_: unknown, row: Line) => shiftText(row, { t, locale: locale.value, zone: zone.value }) }]
    : []),
  { key: 'count', label: t('tip.report.columns.count'), align: 'right', priority: 3, format: (_, row) => String(row.count) },
  { ...amount('card'), priority: 5 },
  { ...amount('cash'), priority: 6 },
  { ...amount('other'), priority: 7 },
  { ...amount('total'), priority: 2 },
]);

// One table shows either view: each view's columns read only the rows of their own view.
const rows = computed<Row[]>(() => (owing.value ? dueLines.value : lines.value));
const tableColumns = computed(() => (owing.value ? dueColumns.value : columns.value) as DataTableColumn<Row>[]);

const owedSomething = (row: Row): row is DueLine => 'owed' in row && row.pending > 0;
const actions = computed<DataTableAction<Row>[]>(() =>
  owing.value ? [{ id: 'pay', label: t('tip.payout.pay'), icon: 'ion:cash-outline', hidden: (row) => !owedSomething(row) }] : [],
);
const paying = shallowRef<DueLine | null>(null);
const payOpen = shallowRef(false);

function act({ row }: { actionId: string; row: Row }): void {
  if (!owedSomething(row)) return;
  paying.value = row;
  payOpen.value = true;
}

const exporting = shallowRef(false);
const canExport = computed(() => Boolean(onScreen.value.data.value && money.value) && !exporting.value);

/** The file of the view on screen, or none while it has not loaded. */
function fileOnScreen(): [string, string] | null {
  const inMoney = money.value;
  if (!inMoney) return null;
  const say = { t, locale: locale.value, zone: zone.value, money: inMoney };
  if (owing.value) return due.data.value ? [dueFilename(today.value, t), dueCsv(due.data.value.rows, say)] : null;
  return data.value ? [reportFilename(data.value, t), reportCsv(data.value, say)] : null;
}

async function exportCsv(): Promise<void> {
  const file = fileOnScreen();
  if (!file || exporting.value) return;
  exporting.value = true;
  try {
    await saveCsv(file[0], file[1], t);
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <AppPage
    :title="$t('tip.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('tip.tabs.label')"
  >
    <ListNotices
      testid="tip-report"
      :status="status"
      :error="error"
    />
    <template v-if="!blocked">
      <div
        v-if="owing"
        class="ep-stat-grid ion-margin-bottom"
      >
        <StatCard
          :label="$t('tip.report.due.pending')"
          :value="duePending"
          icon="ion:time-outline"
          :tone="6"
          :loading="!due.data.value"
          testid="tip-report-due-pending"
        />
      </div>
      <TipFigures
        v-else
        class="ion-margin-bottom"
        testid="tip-report-figures"
        :figures="data?.totals"
      />
      <DataTable
        testid="tip-report"
        fill
        :rows="rows"
        row-key="key"
        :page-size="100"
        :page-size-chooser="false"
        :entity-label="{ one: $t('tip.report.entity.one'), many: $t('tip.report.entity.many') }"
        :loading="onScreen.pending.value"
        :error="tableError"
        :labels="{ loading: $t('tip.report.loading'), loadError: $t('tip.report.loadError'), retry: $t('sale.live.retry') }"
        :columns="tableColumns"
        :actions="actions"
        route-query
        @action="act"
        @retry="onScreen.refresh()"
      >
        <template #toolbar>
          <PeriodSelect
            v-if="!owing"
            testid="tip-report-period"
            :value="period"
            @pick="pick"
          />
          <ion-select
            data-testid="tip-report-by"
            interface="popover"
            :value="view"
            :aria-label="$t('tip.report.by.label')"
            @ion-change="pickView($event.detail.value)"
          >
            <ion-select-option
              v-for="option in REPORT_VIEWS"
              :key="option"
              :value="option"
            >
              {{ $t(`tip.report.by.${option}`) }}
            </ion-select-option>
          </ion-select>
          <ion-button
            size="small"
            fill="outline"
            data-testid="tip-report-export"
            :aria-label="$t('tip.report.export')"
            :title="$t('tip.report.export')"
            :disabled="!canExport"
            @click="exportCsv"
          >
            <HubIcon
              slot="icon-only"
              name="ion:download-outline"
            />
          </ion-button>
        </template>
        <template #empty>
          <EmptyState
            v-if="owing"
            data-testid="tip-report-due-empty"
            icon="checkmark-done-outline"
            :heading="$t('tip.report.due.empty')"
            :message="$t('tip.report.due.emptyMessage')"
          />
          <EmptyState
            v-else-if="noShifts"
            data-testid="tip-report-no-shifts"
            icon="time-outline"
            :heading="$t('tip.report.noShifts.heading')"
            :message="$t('tip.report.noShifts.message')"
          />
          <EmptyState
            v-else
            data-testid="tip-report-empty"
            icon="wallet-outline"
            :heading="$t('tip.report.empty')"
            :message="$t('tip.report.emptyMessage')"
          />
        </template>
      </DataTable>
      <PayoutModal
        v-model:open="payOpen"
        :person="paying"
      />
    </template>
  </AppPage>
</template>
