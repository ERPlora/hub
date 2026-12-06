<script setup lang="ts">
// «Analyze» of a list's toolbar: a new report whose starting data are this list with the filters it has set now, on
// the list's period, with those filters as the list shows them for the notebook's header. Only where Reports is on and
// for whoever may ask for reports. Reports reads every row in its own order, so the list's paging and order never
// travel, nor a filter left empty. base names the operation, never Reports' code.
import { type InputOf, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, toastError, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { type PeriodKey, reportPeriod } from '../lib/analyze';
import { useBaseI18n } from '../lib/i18n';

type SourceKey = NonNullable<InputOf<'reports.report.create'>['sources']>[number]['key'];

const props = defineProps<{
  /** The list's key among Reports' sources (`sales`, `invoices`…). */
  source: SourceKey;
  /** What the list sends to its list operation now, under the same names. */
  params: object;
  testid: string;
  /** As tall as the other buttons of a page, not a list's toolbar's. */
  regular?: boolean;
  /** The names of the list's two days when its rows are dated: they become the report's period. */
  dates?: readonly [string, string];
  /** The list's named period while it rules instead of its days («Today»). */
  rolling?: PeriodKey;
  /** Each filter set as the list shows it (`filterTexts`). */
  shown?: readonly string[];
}>();

const ORDER_AND_PAGING = new Set(['limit', 'offset', 'sort', 'dir', 'descending']);
/** What a report keeps of the filters of a list: so many, so long. */
const SHOWN_MAX = 12;
const SHOWN_LENGTH = 120;

const session = useSession();
const client = useLiveClient();
const router = useRouter();
const { t } = useBaseI18n();

const offered = computed(
  () => session.can('reports.manage') && (session.me.value?.apps ?? []).some((app) => app.label === 'reports' && app.state === 'on'),
);
const pending = ref(false);
const name = computed(() => (pending.value ? t('base.analyze.pending') : t('base.analyze.button')));

const unset = (value: unknown): boolean =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

function filtersOf(params: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([key, value]) => !ORDER_AND_PAGING.has(key) && !unset(value)));
}

const cut = (text: string): string => (text.length > SHOWN_LENGTH ? `${text.slice(0, SHOWN_LENGTH - 1)}…` : text);

function shownOf(params: Record<string, unknown>): string[] {
  const search = typeof params.search === 'string' ? [t('base.analyze.search', { text: params.search })] : [];
  return [...(props.shown ?? []), ...search].slice(0, SHOWN_MAX).map(cut);
}

async function analyze(): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    const { params, period } = reportPeriod(filtersOf(props.params), props.dates, props.rolling);
    const report = await client.api.call('reports.report.create', {
      sources: [{ key: props.source, params, shown: shownOf(params) }],
      ...period,
    });
    await router.push(`/reports/reports/${report.id}`);
  } catch (error) {
    toastError(t('base.analyze.failed', { reason: error instanceof Error ? error.message : String(error) }));
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <ion-button
    v-if="offered"
    class="ion-no-margin"
    :size="regular ? undefined : 'small'"
    fill="outline"
    :data-testid="testid"
    :disabled="pending"
    :aria-label="name"
    :title="name"
    @click="analyze"
  >
    <ion-spinner
      v-if="pending"
      slot="icon-only"
      name="crescent"
    />
    <HubIcon
      v-else
      slot="icon-only"
      name="ion:trending-up-outline"
    />
  </ion-button>
</template>
