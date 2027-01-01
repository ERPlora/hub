<script setup lang="ts">
import { InlineFeedback, type Money } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, useNarrowPage, vNativeAria } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSegment, IonSegmentButton, IonSkeletonText } from '@ionic/vue';
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';

import { saveCsv } from '../../../../base/frontend/lib/download';
import { useT } from '../../../../base/frontend/lib/translate';
import type { BlockOut, BlockResultOut } from '../../../../frontend/generated/operation-types/reports';
import { availableViews, CHART_ICONS, chartOf, errorAction, pinnable, tableOfChart } from '../lib/outputs';
import BlockMenu from './BlockMenu.vue';
import BlockOutputs from './BlockOutputs.vue';
import './report-block.css';

const props = defineProps<{
  block: BlockOut;
  canManage: boolean;
  money?: Money;
  calculating?: boolean;
  first?: boolean;
  last?: boolean;
  saved?: boolean;
}>();
const emit = defineEmits<{
  recalculate: [block: BlockOut];
  again: [block: BlockOut];
  chart: [block: BlockOut, chart: BlockOut['chart']];
  change: [value: { block: BlockOut; request: string }];
  duplicate: [block: BlockOut];
  up: [block: BlockOut];
  down: [block: BlockOut];
  delete: [block: BlockOut];
  home: [block: BlockOut, pinned: boolean];
  download: [file: Extract<BlockResultOut['outputs'][number], { type: 'file' }>];
}>();
const t = useT();
const client = useLiveClient();
const narrow = useNarrowPage();
const showData = shallowRef(false);
const editing = shallowRef(false);
const changeText = shallowRef('');
const csvPending = shallowRef(false);
const csvError = shallowRef('');
const chart = computed(() => chartOf(props.block));
const views = computed(() => availableViews(props.block));
// On a narrow screen the chart kinds and the data move into the block's menu, which only a manager has.
const folded = computed(() => props.canManage && narrow.value);
const showKinds = computed(() => props.canManage && !folded.value && views.value.length > 0);
const chartView = computed(() => props.block.chart || chart.value?.kind || '');
const recovery = computed(() => errorAction(props.block.result?.error?.reason));
const dataOutput = computed(() => (chart.value ? [tableOfChart(chart.value, t('reports.block.value'))] : []));
const canPin = computed(() => Boolean(props.saved) && pinnable(props.block));
const canExportCsv = computed(() => props.block.result?.outputs.some((output) => output.type === 'table' || output.type === 'chart') ?? false);

async function exportCsv(): Promise<void> {
  if (csvPending.value) return;
  csvPending.value = true;
  csvError.value = '';
  try {
    const file = await client.api.call('reports.block.csv', { id: props.block.id });
    await saveCsv(file.filename, file.csv, t);
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : String(failure);
    csvError.value = t('reports.block.exportFailed', { reason });
  } finally {
    csvPending.value = false;
  }
}

const changeField = useTemplateRef<{ $el: HTMLIonInputElement }>('changeField');

// The field comes out at the foot of the block, which may be below the screen: the focus brings it into view.
async function beginChange(): Promise<void> {
  editing.value = true;
  changeText.value = '';
  await nextTick();
  await changeField.value?.$el.setFocus();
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
        <span class="ep-text-two-lines">{{ block.request }}</span>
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
              v-native-aria="{ 'aria-label': $t(`reports.block.charts.${view}`) }"
              :value="view"
              :data-testid="`block-${block.id}-chart-${view}`"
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
            v-native-aria="{ 'aria-expanded': String(showData) }"
            fill="clear"
            :data-testid="`block-${block.id}-data`"
            :aria-label="$t('reports.block.data')"
            :title="$t('reports.block.data')"
            @click="showData = !showData"
          >
            <HubIcon
              slot="icon-only"
              name="ion:grid-outline"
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
          :pinnable="canPin"
          @edit="beginChange"
          @chart="(changed, view) => emit('chart', changed, view)"
          @data="showData = !showData"
          @csv="exportCsv"
          @duplicate="emit('duplicate', $event)"
          @up="emit('up', $event)"
          @down="emit('down', $event)"
          @home="(pinned, on) => emit('home', pinned, on)"
          @delete="emit('delete', $event)"
        />
      </div>
    </header>

    <InlineFeedback
      v-if="csvError"
      tone="danger"
      answers
      :heading="csvError"
      :data-testid="`block-${block.id}-export-error`"
    />
    <div
      v-if="calculating"
      class="report-block__state"
      data-testid="block-calculating"
    >
      <ol class="report-block__steps">
        <li><HubIcon name="ion:checkmark-circle-outline" />{{ $t('reports.block.reading') }}</li>
        <li><HubIcon name="ion:ellipse" />{{ $t('reports.block.analyzing') }}</li>
        <li><HubIcon name="ion:ellipse" />{{ $t('reports.block.preparing') }}</li>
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
          v-else-if="recovery === 'again' && canManage"
          fill="outline"
          :data-testid="`block-${block.id}-again`"
          @click="emit('again', block)"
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
    <form
      v-if="editing"
      class="report-block__edit"
      @submit.prevent="change"
    >
      <ion-input
        ref="changeField"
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
