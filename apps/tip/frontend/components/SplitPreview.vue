<script setup lang="ts">
// Tip pooling → «Preview» (TIP-F10): a day's split under the rules of now, live (`tip.policy.preview`), today (the
// business's day, which turns at midnight by itself) to begin with: the day's tips, declared cash and unassigned above, and a line per person with
// their role, hours, tips, what they declared, contribute, receive and are left with. Nothing is saved. A day without
// tips is the empty state, not a failure; with rules and Time clock off, the server's words take the lines' place.
// An approved day (`tip.pool.get`, TIP-F11) shows what was fixed instead, and the day's strip above the lines says
// whether it is approved and offers to approve or reopen it.
import { DataTable, type DataTableColumn, DateField, EmptyState, InlineFeedback, StatCard, type StatCardTone } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import ListNotices, { blockingError } from '../../../sale/frontend/components/backoffice/ListNotices.vue';
import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { formatMoney } from '../../../sale/frontend/lib/format';
import { useAddressDay } from '../../../../base/frontend/lib/address-choice';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import { hoursText } from '../lib/split';
import type { PoolOut } from '../operations/pools';
import type { PreviewLineOut, PreviewOut } from '../operations/split';
import SplitDayBar from './SplitDayBar.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

type Amount = 'tips' | 'declared' | 'gives' | 'receives' | 'total';
type Figure = 'tips' | 'declared' | 'unassigned';

const FIGURES: readonly { id: Figure; icon: string; tone: StatCardTone }[] = [
  { id: 'tips', icon: 'ion:wallet-outline', tone: 1 },
  { id: 'declared', icon: 'ion:cash-outline', tone: 3 },
  { id: 'unassigned', icon: 'ion:help-circle-outline', tone: 4 },
];

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();

const today = useBusinessToday();
/** The day picked, in the address; none: the business's day. */
const day = useAddressDay('day', () => today.value);

const { data, status, pending, error, refresh } = useLive('tip.policy.preview', () => ({ day: day.value }));
const pool = useLive('tip.pool.get', () => ({ day: day.value }));
/** The day picked, approved: what was fixed then, which no failure of the preview takes off the screen. */
const fixed = computed<PoolOut | undefined>(() => (pool.data.value?.settled && pool.data.value.day === day.value ? pool.data.value : undefined));
const blocked = computed(() => blockingError(error.value));
const previewFailed = computed(() => readFailed(status.value, error.value, data.value !== undefined));
const failedWith = (code: string) => !fixed.value && previewFailed.value && error.value?.code === code;
const noTips = computed(() => failedWith('tip.day_without_tips'));
const attendanceOff = computed(() => failedWith('tip.attendance_off'));
const tableError = computed(() => {
  if (readFailed(pool.status.value, pool.error.value, pool.data.value !== undefined)) return pool.error.value?.message;
  return !fixed.value && previewFailed.value && !noTips.value ? error.value?.message : undefined;
});
/** The preview as the server last answered it; none while it fails. */
const preview = computed<PreviewOut | undefined>(() => (readFailed(status.value, error.value, data.value !== undefined) ? undefined : data.value));
/** What is on screen: nothing for a day without tips (the last day's figures stay in `data` until another comes). */
const shown = computed<PreviewOut | PoolOut | undefined>(() => fixed.value ?? (noTips.value ? undefined : data.value));
const unshared = computed(() => !fixed.value && preview.value !== undefined && !preview.value.has_rules);

function retry(): void {
  refresh();
  pool.refresh();
}

const cash = (cents: number): string => formatMoney(cents, locale.value, money.value);
const amount = (key: Amount): DataTableColumn<PreviewLineOut> => ({
  key,
  label: t(`tip.split.preview.columns.${key}`),
  align: 'right',
  format: (_, row) => cash(row[key]),
});

const columns = computed<DataTableColumn<PreviewLineOut>[]>(() => [
  { key: 'member_name', label: t('tip.split.preview.columns.person') },
  { key: 'role_name', label: t('tip.split.preview.columns.role'), priority: 6, format: (_, row) => row.role_name || '—' },
  {
    key: 'worked_seconds',
    label: t('tip.split.preview.columns.hours'),
    align: 'right',
    priority: 7,
    format: (_, row) => hoursText(row.worked_seconds, locale.value),
  },
  { ...amount('tips'), priority: 3 },
  { ...amount('declared'), priority: 8 },
  { ...amount('gives'), priority: 4 },
  { ...amount('receives'), priority: 5 },
  { ...amount('total'), priority: 2 },
]);

const figures = computed(() =>
  FIGURES.map(({ id, icon, tone }) => ({ id, icon, tone, label: t(`tip.split.preview.figures.${id}`), value: shown.value ? cash(shown.value[id]) : null })),
);
</script>

<template>
  <ListNotices
    testid="tip-split-preview"
    :status="status"
    :error="error"
  />
  <template v-if="!blocked">
    <div
      v-if="!noTips && !attendanceOff"
      class="ep-stat-grid ion-margin-bottom"
      data-testid="tip-split-preview-figures"
    >
      <StatCard
        v-for="figure in figures"
        :key="figure.id"
        :label="figure.label"
        :value="figure.value"
        :icon="figure.icon"
        :tone="figure.tone"
        :loading="!shown"
        :testid="`tip-split-preview-figure-${figure.id}`"
      />
    </div>
    <InlineFeedback
      v-if="unshared"
      class="ion-margin-bottom"
      tone="info"
      data-testid="tip-split-preview-no-rules"
    >
      {{ $t('tip.split.noRules') }}
    </InlineFeedback>
    <SplitDayBar
      :day="day"
      :pool="pool.data.value"
      :preview="preview"
    />
    <InlineFeedback
      v-if="attendanceOff"
      tone="warning"
      data-testid="tip-split-preview-attendance-off"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      testid="tip-split-preview"
      fill
      :rows="shown?.rows ?? []"
      row-key="member_id"
      :page-size="100"
      :page-size-chooser="false"
      :entity-label="{ one: $t('tip.split.preview.entity.one'), many: $t('tip.split.preview.entity.many') }"
      :loading="pending && !fixed"
      :error="tableError"
      :labels="{ loading: $t('tip.split.preview.loading'), loadError: $t('tip.split.preview.loadError'), retry: $t('sale.live.retry') }"
      :columns="columns"
      route-query="preview"
      @retry="retry()"
    >
      <template #toolbar>
        <DateField
          :model-value="day"
          compact
          required
          testid="tip-split-preview-day"
          :label="$t('tip.split.preview.day')"
          @update:model-value="day = $event"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="tip-split-preview-empty"
          icon="wallet-outline"
          :heading="noTips ? $t('tip.split.preview.noTips') : $t('tip.split.preview.nobody')"
          :message="noTips ? $t('tip.split.preview.noTipsMessage') : undefined"
        />
      </template>
    </DataTable>
  </template>
</template>
