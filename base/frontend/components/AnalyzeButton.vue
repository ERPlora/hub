<script setup lang="ts">
// «Analyze» of a list's toolbar: a new report whose starting data are this list with the filters it has set now. Only
// where Reports is on and for whoever may ask for reports. Reports reads every row in its own order, so the list's
// paging and order never travel, nor a filter left empty. base names the operation, never Reports' code.
import { type InputOf, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, toastError, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useBaseI18n } from '../lib/i18n';

type SourceKey = NonNullable<InputOf<'reports.report.create'>['sources']>[number]['key'];

const props = defineProps<{
  /** The list's key among Reports' sources (`sales`, `invoices`…). */
  source: string;
  /** What the list sends to its list operation now, under the same names. */
  params: object;
  testid: string;
  /** As tall as the other buttons of a page, not a list's toolbar's. */
  regular?: boolean;
}>();

const ORDER_AND_PAGING = new Set(['limit', 'offset', 'sort', 'dir', 'descending']);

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

async function analyze(): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    const report = await client.api.call('reports.report.create', {
      sources: [{ key: props.source as SourceKey, params: filtersOf(props.params) }],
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
