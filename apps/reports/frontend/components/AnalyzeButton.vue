<script setup lang="ts">
// «Analyze», the piece Reports puts on the toolbar of every list that downloads (`table_tools` of its AppConfig): a new
// report whose starting data are this list, by the name of its read, with the filters it has set now as the list shows
// them and its title (or its screen's name) as their name; the server makes the list's days the report's period. Reports reads every row in
// its own order, so the list's paging and order never travel, nor a filter left empty. The shell mounts it only where
// Reports is on and for whoever may ask for reports; in a phone's folded menu it is a row with its icon and its name.
import { type DataTableToolProps, useTableToolMenu } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, toastError, useSession } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonSpinner } from '@ionic/vue';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { filterTexts } from '../../../../base/frontend/lib/filter-texts';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { screenTitle } from '../../../../base/frontend/lib/screen-title';

const props = defineProps<DataTableToolProps>();

const ORDER_AND_PAGING = new Set(['limit', 'offset', 'sort', 'dir', 'descending']);
/** What a report keeps of the filters of a list: so many, so long. */
const SHOWN_MAX = 12;
const SHOWN_LENGTH = 120;
const ICON = 'ion:trending-up-outline';

const menu = useTableToolMenu();
const client = useLiveClient();
const router = useRouter();
const route = useRoute();
const session = useSession();
const { t, locale } = useBaseI18n();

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
  // A day the list reads as its first and last one is the report's period, so it is no filter to say.
  const columns = props.filterColumns.filter(({ key, filter }) => filter?.type !== 'date' || (filter.key ?? key) in params);
  const shown = filterTexts(columns, props.filters, { locale: locale.value, t });
  return [...shown, ...search].slice(0, SHOWN_MAX).map(cut);
}

async function analyze(): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  try {
    const params = filtersOf(props.listQuery.params);
    const source = { key: props.listQuery.operation, params, shown: shownOf(params) };
    const title = props.title || screenTitle(session.menu.value, route.path, t);
    const named = title ? { name: title } : {};
    const report = await client.api.call('reports.report.create', {
      sources: [{ ...source, ...named }],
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
  <ion-item
    v-if="menu"
    button
    :detail="false"
    :disabled="pending"
    @click="menu.closeThen(analyze)"
  >
    <HubIcon
      slot="start"
      :name="ICON"
    />
    <ion-label>{{ name }}</ion-label>
  </ion-item>
  <ion-button
    v-else
    class="ion-no-margin"
    size="small"
    fill="outline"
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
      :name="ICON"
    />
  </ion-button>
</template>
