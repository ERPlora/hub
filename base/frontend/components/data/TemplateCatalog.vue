<script setup lang="ts">
// The server gives one template per kind of business, in the business's language, already ordered. «Use template»
// only emits the template; the page reads it, and `busy` spins its button meanwhile.
import { DataTable, type DataTableAction, type DataTableActionEvent, type DataTableColumn } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import ReconnectingNotice from '../ReconnectingNotice.vue';
import { templateMatches } from '../../lib/data';
import { useBaseI18n } from '../../lib/i18n';
import type { TemplateOut } from '../../../../frontend/generated/operation-types/base';
import { readFailed } from '../../lib/live-read';

const props = withDefaults(defineProps<{ busy?: string }>(), { busy: '' });
const emit = defineEmits<{ use: [template: TemplateOut] }>();

const { t, locale } = useBaseI18n();
const { data, status, error: readError, refresh } = useLive('base.blueprint.list', {});
const search = ref('');

type Row = TemplateOut & { country_name: string; brings: string };

function countryName(code: string): string {
  if (!code) return '';
  try {
    return new Intl.DisplayNames([locale.value], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

const rows = computed<Row[]>(() =>
  (data.value?.templates ?? [])
    .filter((item) => templateMatches(item, search.value))
    .map((item) => ({
      ...item,
      country_name: countryName(item.country),
      brings: item.contents.map((part) => `${part.label} · ${part.rows}`).join(', '),
    })),
);

const columns = computed<DataTableColumn<Row>[]>(() => [
  { key: 'name', label: t('base.data.review.name') },
  { key: 'description', label: t('base.data.import.description'), priority: 5, minWidth: '14rem' },
  { key: 'country_name', label: t('base.data.import.country'), priority: 3 },
  {
    key: 'version',
    label: t('base.data.import.version'),
    priority: 4,
    format: (value) => t('base.data.import.versionValue', { version: String(value) }),
  },
  { key: 'brings', label: t('base.data.import.brings'), priority: 2, minWidth: '12rem' },
]);

const actions = computed<DataTableAction<Row>[]>(() => [
  {
    id: 'use',
    label: t('base.data.import.use'),
    icon: 'ion:download-outline',
    pinned: true,
    color: 'primary',
    loading: (row) => row.key === props.busy,
    disabled: () => props.busy !== '',
  },
]);

const failed = computed(() => readFailed(status.value, readError.value, data.value !== undefined) && data.value === undefined);
const loading = computed(() => data.value === undefined && !failed.value);
const error = computed(() => (failed.value ? t('base.data.import.loadError') : undefined));
const noMatch = computed(() => Boolean(search.value.trim()) && (data.value?.templates.length ?? 0) > 0);

function onAction(event: DataTableActionEvent<Row>): void {
  const chosen = data.value?.templates.find((item) => item.key === event.row.key);
  if (event.actionId === 'use' && chosen) emit('use', chosen);
}
</script>

<template>
  <ReconnectingNotice :status="status" />
  <div
    v-if="loading"
    class="templates-loading"
    data-testid="templates-loading"
    aria-busy="true"
  >
    {{ t('base.data.import.loading') }}
  </div>
  <DataTable
    v-else
    v-model:search="search"
    :columns="columns"
    :rows="rows"
    row-key="key"
    :actions="actions"
    searchable
    :search-placeholder="t('base.data.import.search')"
    :empty-message="noMatch ? t('base.data.import.noMatch') : t('base.data.import.empty')"
    :error="error"
    :page-size-chooser="false"
    testid="templates"
    route-query
    @action="onAction"
    @retry="refresh"
  />
</template>

<style scoped>
.templates-loading {
  padding: 24px 0;
  color: var(--ion-color-medium);
  text-align: center;
}
</style>
