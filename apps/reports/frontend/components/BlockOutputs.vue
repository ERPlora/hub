<script setup lang="ts">
import { BarChart, BarList, formatQuantity, LineChart, StatCard, type Money } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonBadge, IonButton, IonItem, IonLabel } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { ChartView, Output } from '../operations';
import { figureText, tableCell, tableOfChart, type ChartOutput, type TableOutput } from '../lib/outputs';

const props = defineProps<{
  outputs: readonly Output[];
  chartView: ChartView | '';
  label: string;
  money?: Money;
}>();
const emit = defineEmits<{ download: [file: Extract<Output, { type: 'file' }>] }>();
const locale = useLocale();
const t = useT();
const touched = shallowRef('');
const figures = computed(() => props.outputs.filter((output) => output.type === 'figure'));
const texts = computed(() => props.outputs.filter((output) => output.type === 'text'));
const chart = computed(() => props.outputs.find((output): output is ChartOutput => output.type === 'chart'));
const rest = computed(() => props.outputs.filter((output) => output.type === 'table' || output.type === 'image' || output.type === 'file'));
const kind = computed(() => props.chartView || chart.value?.kind || '');
const chartTable = computed(() => (chart.value ? [tableOfChart(chart.value, t('reports.block.value'))] : []));
const barItems = computed(() => {
  const current = chart.value;
  if (!current) return [];
  return current.labels.map((label, index) => {
    const value = current.values[index] ?? null;
    return { label, value, text: value === null ? '—' : formatQuantity(value, locale.value) };
  });
});

function tone(index: number): 1 | 2 | 3 | 4 | 5 | 6 {
  return ((index % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
}

function showTouched(event: PointerEvent): void {
  if (!chart.value || !(event.target instanceof Element)) return;
  const area = event.target.closest('.ep-chart__area');
  if (!area) return;
  const rect = area.getBoundingClientRect();
  const ratio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
  const index = Math.max(0, Math.min(chart.value.labels.length - 1, Math.floor(ratio * chart.value.labels.length)));
  const value = chart.value.values[index];
  touched.value = `${chart.value.labels[index]}: ${value === null ? '—' : formatQuantity(value, locale.value)}`;
}

function rowsOf(output: TableOutput, index: number): unknown[][] {
  return output.rows.map((row) => [index, ...row]);
}
</script>

<template>
  <div
    class="block-outputs"
    @pointerdown="showTouched"
  >
    <p
      v-for="(output, index) in texts"
      :key="index"
      class="block-outputs__text"
    >
      {{ output.text }}
    </p>
    <div
      v-if="figures.length"
      class="ep-stat-grid"
    >
      <StatCard
        v-for="(output, index) in figures"
        :key="output.label"
        :label="output.label"
        :value="figureText(output, locale, money)"
        icon="ion:trending-up-outline"
        :tone="tone(index)"
        :data-testid="`block-figure-${index}`"
      />
    </div>
    <div
      v-if="chart && kind !== 'table'"
      class="block-outputs__chart"
    >
      <LineChart
        v-if="kind === 'line'"
        :labels="chart.labels"
        :series="[{ label: chart.title || label, values: chart.values }]"
        :description="chart.title || label"
      />
      <BarChart
        v-else-if="kind === 'bar'"
        :labels="chart.labels"
        :series="[{ label: chart.title || label, values: chart.values }]"
        :description="chart.title || label"
      />
      <BarList
        v-else-if="kind === 'list'"
        :items="barItems"
        :description="chart.title || label"
      />
      <output
        v-if="touched"
        class="block-outputs__value ep-glass"
        role="status"
      >{{ touched }}</output>
    </div>
    <template v-for="(output, index) in (kind === 'table' ? chartTable : rest)">
      <div
        v-if="output.type === 'table'"
        :key="`table-${index}`"
        class="block-outputs__scroll"
        role="region"
        tabindex="0"
        :aria-label="label"
        data-testid="block-output-table"
      >
        <table>
          <caption>{{ label }}</caption>
          <thead>
            <tr>
              <th
                v-for="column in output.columns"
                :key="column"
                scope="col"
              >
                {{ column }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, rowIndex) in rowsOf(output, index)"
              :key="rowIndex"
            >
              <td
                v-for="(value, cell) in row.slice(1)"
                :key="cell"
                :class="{ 'is-number': typeof value === 'number' }"
              >
                {{ tableCell(value, locale) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <figure
        v-else-if="output.type === 'image'"
        :key="`image-${index}`"
        class="block-outputs__image"
      >
        <img
          :src="`data:${output.media_type};base64,${output.data}`"
          :alt="label"
        >
        <figcaption>
          <ion-badge color="medium">
            {{ $t('reports.block.image') }}
          </ion-badge>{{ label }}
        </figcaption>
      </figure>
      <ion-item
        v-else-if="output.type === 'file'"
        :key="`file-${index}`"
      >
        <HubIcon name="ion:document-outline" />
        <ion-label>{{ output.name }}</ion-label>
        <ion-button
          slot="end"
          fill="clear"
          data-testid="block-file-download"
          :aria-label="$t('reports.block.download')"
          :title="$t('reports.block.download')"
          @click="emit('download', output)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:download-outline"
          />
        </ion-button>
      </ion-item>
    </template>
  </div>
</template>

<style scoped>
.block-outputs .ep-stat-grid {
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  margin-block-end: 0.75rem;
}

.block-outputs .ep-stat-grid > * {
  grid-column: auto;
}

.block-outputs .ep-stat-card {
  min-height: 0;
}

.block-outputs__text {
  margin: 0 0 0.75rem;
  color: var(--ep-text-muted);
  line-height: 1.5;
}

.block-outputs__chart {
  position: relative;
  min-width: 0;
}

.block-outputs__value {
  position: absolute;
  inset-block-start: 0.5rem;
  inset-inline-end: 0.5rem;
  padding: 0.35rem 0.6rem;
  border-radius: var(--ep-radius-sm);
  font-variant-numeric: tabular-nums;
}

.block-outputs__scroll {
  max-width: 100%;
  overflow: auto;
  overscroll-behavior: contain;
}

table {
  width: 100%;
  border-collapse: collapse;
}

caption {
  text-align: start;
  color: var(--ep-text-muted);
}

th,
td {
  padding: 0.65rem;
  border-block-end: 1px solid var(--ion-border-color);
  text-align: start;
}

thead {
  position: sticky;
  inset-block-start: 0;
  background: var(--ion-card-background);
}

.is-number {
  text-align: end;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.block-outputs__image img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 20rem;
  margin-inline: auto;
  object-fit: contain;
  border-radius: var(--ep-radius-md);
  background: var(--ep-surface-muted);
}

.block-outputs__image figcaption {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-block-start: 0.5rem;
}
</style>
