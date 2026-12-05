<script setup lang="ts">
import { InlineFeedback, type Money } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, toastError, toastSuccess, useNarrowPage } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSegment, IonSegmentButton, IonSkeletonText } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import type { BlockOut, ChartView, Output, SourceOut } from '../operations';
import { saveReportExport } from '../lib/exports';
import { availableViews, CHART_ICONS, chartOf, errorAction, tableOfChart } from '../lib/outputs';
import BlockMenu from './BlockMenu.vue';
import BlockOutputs from './BlockOutputs.vue';

const props = defineProps<{
  block: BlockOut;
  canManage: boolean;
  money?: Money;
  calculating?: boolean;
  correcting?: boolean;
  first?: boolean;
  last?: boolean;
}>();
const emit = defineEmits<{
  recalculate: [block: BlockOut];
  chart: [block: BlockOut, chart: ChartView];
  change: [value: { block: BlockOut; request: string }];
  duplicate: [block: BlockOut];
  up: [block: BlockOut];
  down: [block: BlockOut];
  delete: [block: BlockOut];
  download: [file: Extract<Output, { type: 'file' }>];
}>();
const t = useT();
const client = useLiveClient();
const narrow = useNarrowPage();
const showCode = shallowRef(false);
const showData = shallowRef(false);
const editing = shallowRef(false);
const changeText = shallowRef('');
const csvPending = shallowRef(false);
const csvError = shallowRef('');
const chart = computed(() => chartOf(props.block));
const views = computed(() => availableViews(props.block));
// On a narrow screen the chart kinds, data and code move into the block's menu, which only a manager has.
const folded = computed(() => props.canManage && narrow.value);
const showKinds = computed(() => props.canManage && !folded.value && views.value.length > 0);
const chartView = computed(() => props.block.chart || chart.value?.kind || '');
const source = computed(() => props.block.sources.map((item: SourceOut) => item.label).join(', '));
const recovery = computed(() => errorAction(props.block.result?.error?.code));
const dataOutput = computed(() => (chart.value ? [tableOfChart(chart.value, t('reports.block.value'))] : []));
const canExportCsv = computed(() => props.block.result?.outputs.some((output) => output.type === 'table' || output.type === 'chart') ?? false);

async function copyCode(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.block.code);
    toastSuccess(t('reports.block.copied'));
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : t('reports.block.copyFailed'));
  }
}

async function exportCsv(): Promise<void> {
  if (csvPending.value) return;
  csvPending.value = true;
  csvError.value = '';
  try {
    const file = await client.api.call('reports.block.csv', { id: props.block.id });
    await saveReportExport(file, t);
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : String(failure);
    csvError.value = t('reports.block.exportFailed', { reason });
  } finally {
    csvPending.value = false;
  }
}

function beginChange(): void {
  editing.value = true;
  changeText.value = '';
}

function change(): void {
  const request = changeText.value.trim();
  if (!request) return;
  emit('change', { block: props.block, request });
  editing.value = false;
}
</script>

<template>
  <article
    class="report-block ep-surface"
    :data-block-id="block.id"
    :aria-busy="calculating || undefined"
  >
    <header class="report-block__head">
      <h2
        class="report-block__request"
        :title="block.request"
      >
        <HubIcon name="ion:sparkles-outline" />
        <span>{{ block.request }}</span>
      </h2>
      <div class="report-block__actions">
        <template v-if="block.result?.status === 'done'">
          <ion-segment
            v-if="showKinds"
            :value="chartView"
            :aria-label="$t('reports.block.chartType')"
          >
            <ion-segment-button
              v-for="view in views"
              :key="view"
              :value="view"
              :data-testid="`block-${block.id}-chart-${view}`"
              :aria-label="$t(`reports.block.charts.${view}`)"
              :title="$t(`reports.block.charts.${view}`)"
              :aria-pressed="chartView === view"
              @click="emit('chart', block, view)"
            >
              <HubIcon :name="CHART_ICONS[view]" />
            </ion-segment-button>
          </ion-segment>
          <span
            v-if="showKinds"
            class="report-block__separator"
            aria-hidden="true"
          />
          <ion-button
            v-if="chart && !folded"
            fill="clear"
            :data-testid="`block-${block.id}-data`"
            :aria-label="$t('reports.block.data')"
            :title="$t('reports.block.data')"
            :aria-expanded="showData"
            @click="showData = !showData"
          >
            <HubIcon
              slot="icon-only"
              name="ion:grid-outline"
            />
          </ion-button>
          <ion-button
            v-if="!folded"
            fill="clear"
            :data-testid="`block-${block.id}-code`"
            :aria-label="$t('reports.block.code')"
            :title="$t('reports.block.code')"
            :aria-expanded="showCode"
            @click="showCode = !showCode"
          >
            <HubIcon
              slot="icon-only"
              name="ion:code-slash-outline"
            />
          </ion-button>
        </template>
        <ion-button
          v-if="block.result"
          fill="clear"
          :data-testid="`block-${block.id}-recalculate`"
          :aria-label="$t('reports.block.recalculate')"
          :title="$t('reports.block.recalculate')"
          :disabled="calculating"
          @click="emit('recalculate', block)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:refresh-outline"
          />
        </ion-button>
        <BlockMenu
          v-if="canManage"
          :block="block"
          :first="first ?? false"
          :last="last ?? false"
          :views="views"
          :chart-view="chartView"
          :folded="folded"
          :can-export-csv="canExportCsv"
          @edit="beginChange"
          @chart="(changed, view) => emit('chart', changed, view)"
          @data="showData = !showData"
          @code="showCode = !showCode"
          @csv="exportCsv"
          @duplicate="emit('duplicate', $event)"
          @up="emit('up', $event)"
          @down="emit('down', $event)"
          @delete="emit('delete', $event)"
        />
      </div>
    </header>

    <InlineFeedback
      v-if="csvError"
      tone="danger"
      :heading="csvError"
      :data-testid="`block-${block.id}-export-error`"
    />
    <div
      v-if="calculating"
      class="report-block__state"
      data-testid="block-calculating"
    >
      <ol class="report-block__steps">
        <li><HubIcon name="ion:checkmark-circle-outline" />{{ $t('reports.block.reading', { source }) }}</li>
        <li><HubIcon name="ion:ellipse" />{{ $t('reports.block.writing') }}</li>
        <li><HubIcon name="ion:ellipse" />{{ $t('reports.block.calculating') }}</li>
        <li v-if="correcting">
          <HubIcon name="ion:ellipse" />{{ $t('reports.block.correcting') }}
        </li>
      </ol>
      <ion-skeleton-text animated />
    </div>
    <InlineFeedback
      v-else-if="block.result?.status === 'empty'"
      tone="neutral"
      :heading="$t('reports.block.empty')"
    />
    <InlineFeedback
      v-else-if="block.result?.status === 'failed'"
      tone="danger"
      :heading="block.result.error?.message || $t('reports.block.failed')"
      :data-testid="`block-${block.id}-error`"
    >
      <template #actions>
        <ion-button
          v-if="recovery === 'retry'"
          fill="outline"
          :data-testid="`block-${block.id}-retry`"
          @click="emit('recalculate', block)"
        >
          {{ $t('reports.retry') }}
        </ion-button>
        <ion-button
          v-else-if="recovery === 'change' && canManage"
          fill="outline"
          :data-testid="`block-${block.id}-change-error`"
          @click="beginChange"
        >
          {{ $t('reports.block.change') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <BlockOutputs
      v-else-if="block.result"
      :outputs="block.result.outputs"
      :chart-view="chartView"
      :label="block.request"
      :money="money"
      @download="emit('download', $event)"
    />
    <p
      v-if="!calculating && block.result?.corrected"
      class="report-block__note"
    >
      <HubIcon name="ion:checkmark-circle-outline" />{{ $t('reports.block.corrected') }}
    </p>
    <section
      v-if="showData && chart"
      class="report-block__fold"
      :data-testid="`block-${block.id}-data-panel`"
    >
      <h3>{{ $t('reports.block.data') }}</h3>
      <BlockOutputs
        :outputs="dataOutput"
        chart-view=""
        :label="block.request"
        :money="money"
      />
    </section>
    <section
      v-if="showCode"
      class="report-block__fold"
      :data-testid="`block-${block.id}-code-panel`"
    >
      <header>
        <h3>Python</h3>
        <ion-button
          fill="clear"
          :data-testid="`block-${block.id}-copy`"
          :aria-label="$t('reports.block.copy')"
          :title="$t('reports.block.copy')"
          @click="copyCode"
        >
          <HubIcon
            slot="icon-only"
            name="ion:copy-outline"
          />
        </ion-button>
      </header>
      <pre><code>{{ block.code }}</code></pre>
    </section>
    <form
      v-if="editing"
      class="report-block__edit"
      @submit.prevent="change"
    >
      <ion-input
        v-model="changeText"
        mode="md"
        fill="outline"
        :data-testid="`block-${block.id}-change-input`"
        :aria-label="$t('reports.block.change')"
        :placeholder="$t('reports.block.changePlaceholder')"
      />
      <ion-button
        type="submit"
        :data-testid="`block-${block.id}-change-submit`"
        :disabled="!changeText.trim()"
      >
        {{ $t('reports.block.apply') }}
      </ion-button>
    </form>
  </article>
</template>

<style scoped>
.report-block {
  min-width: 0;
  padding: 0.75rem 0.875rem 0.875rem;
}

.report-block__head {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 0.25rem 0.5rem;
}

.report-block__request {
  display: flex;
  min-width: 0;
  flex: 1 1 12rem;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 0.95rem;
}

.report-block__request span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-block__actions {
  display: flex;
  flex: none;
  flex-wrap: nowrap;
  align-items: center;
  margin-inline-start: auto;
}

.report-block__actions ion-button,
.report-block__actions ion-segment-button,
.report-block__fold ion-button {
  min-width: 44px;
  min-height: 44px;
  margin: 0;
}

.report-block__actions ion-segment {
  min-width: 0;
  margin: 0;
}

.report-block__separator {
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: var(--ion-border-color);
}

.report-block__steps {
  display: grid;
  gap: 0.35rem;
  margin: 0 0 0.75rem;
  padding: 0;
  color: var(--ep-text-muted);
  list-style: none;
}

.report-block__steps li,
.report-block__note {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.report-block__note {
  margin: 0.75rem 0 0;
  color: var(--ep-text-muted);
  font-size: 0.8rem;
}

.report-block__fold {
  margin-block-start: 0.75rem;
  overflow: hidden;
  border: 1px solid var(--ion-border-color);
  border-radius: var(--ep-radius-md);
}

.report-block__fold > header,
.report-block__fold > h3 {
  margin: 0;
  padding: 0.4rem 0.75rem;
  background: var(--ep-surface-muted);
}

.report-block__fold > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.report-block__fold pre {
  max-height: 16rem;
  margin: 0;
  padding: 0.75rem;
  overflow: auto;
  font-size: 0.8rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.report-block__edit {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-block-start: 0.75rem;
}

.report-block__edit ion-input {
  flex: 1 1 14rem;
  min-height: 44px;
}

ion-item {
  --min-height: 44px;
}
</style>
