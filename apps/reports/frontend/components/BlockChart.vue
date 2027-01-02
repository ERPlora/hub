<script setup lang="ts">
import { BarChart, BarList, LineChart, type Money } from '@erplora/ui/components';
import { computed, shallowRef } from 'vue';

import { useLocale } from '../../../../base/frontend/lib/translate';
import type { ChartOut } from '../../../../frontend/generated/operation-types/reports';
import { chartValueText, type ChartOutput } from '../lib/outputs';
import './report-block.css';

const props = defineProps<{ chart: ChartOutput; kind: ChartOut['kind']; label: string; money?: Money }>();
const locale = useLocale();
const touched = shallowRef('');
const description = computed(() => props.chart.title || props.label);
const series = computed(() => [{ label: description.value, values: props.chart.values }]);
const write = computed(() => chartValueText(props.chart, locale.value, props.money));
const barItems = computed(() =>
  props.chart.labels.map((label, index) => {
    const value = props.chart.values[index] ?? null;
    return { label, value, text: write.value(value) };
  }),
);

function showTouched(event: PointerEvent): void {
  if (!(event.target instanceof Element)) return;
  const area = event.target.closest('.ep-chart__area');
  if (!area) return;
  const { labels, values } = props.chart;
  const rect = area.getBoundingClientRect();
  const ratio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
  const index = Math.max(0, Math.min(labels.length - 1, Math.floor(ratio * labels.length)));
  const value = values[index];
  touched.value = `${labels[index]}: ${write.value(value)}`;
}
</script>

<template>
  <div
    class="block-outputs__chart"
    @pointerdown="showTouched"
  >
    <LineChart
      v-if="kind === 'line'"
      :labels="chart.labels"
      :series="series"
      :description="description"
      :format="write"
    />
    <BarChart
      v-else-if="kind === 'bar'"
      :labels="chart.labels"
      :series="series"
      :description="description"
      :format="write"
    />
    <BarList
      v-else
      :items="barItems"
      :description="description"
    />
    <output
      v-if="touched"
      class="block-outputs__value ep-glass"
      role="status"
    >{{ touched }}</output>
  </div>
</template>
