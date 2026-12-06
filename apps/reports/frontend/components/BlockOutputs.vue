<script setup lang="ts">
import { StatCard, type Money } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonBadge, IonButton, IonItem, IonLabel } from '@ionic/vue';
import { computed } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { ChartView, Output } from '../operations';
import { figureText, tableCell, tableOfChart, type ChartOutput, type TableOutput } from '../lib/outputs';
import BlockChart from './BlockChart.vue';
import './report-block.css';

const props = defineProps<{
  outputs: readonly Output[];
  chartView: ChartView | '';
  label: string;
  money?: Money;
}>();
const emit = defineEmits<{ download: [file: Extract<Output, { type: 'file' }>] }>();
const locale = useLocale();
const t = useT();
const figures = computed(() => props.outputs.filter((output) => output.type === 'figure'));
const texts = computed(() => props.outputs.filter((output) => output.type === 'text'));
const chart = computed(() => props.outputs.find((output): output is ChartOutput => output.type === 'chart'));
const rest = computed(() => props.outputs.filter((output) => output.type === 'table' || output.type === 'image' || output.type === 'file'));
const kind = computed(() => props.chartView || chart.value?.kind || '');
const drawn = computed(() => (kind.value === 'table' || kind.value === '' ? undefined : kind.value));
const chartTable = computed(() => (chart.value ? [tableOfChart(chart.value, t('reports.block.value'))] : []));

function tone(index: number): 1 | 2 | 3 | 4 | 5 | 6 {
  return ((index % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
}

function rowsOf(output: TableOutput, index: number): unknown[][] {
  return output.rows.map((row) => [index, ...row]);
}
</script>

<template>
  <div class="block-outputs">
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
    <BlockChart
      v-if="chart && drawn"
      :chart="chart"
      :kind="drawn"
      :label="label"
    />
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
