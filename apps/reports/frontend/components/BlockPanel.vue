<script setup lang="ts">
// A block put on the Home: calculated again each time the Home opens, with the permissions of whoever looks and never
// with the assistant. Its first figure and its chart as the notebook draws it, under its report's name, the whole card
// opening the report. While it loads, when it fails or with nothing to paint it is the library's figure card.
import { StatCard } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { computed, onMounted, shallowRef } from 'vue';
import { RouterLink } from 'vue-router';

import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useLocale } from '../../../../base/frontend/lib/translate';
import type { BlockOut } from '../../../../frontend/generated/operation-types/reports';
import { figureText, panelOf } from '../lib/outputs';
import BlockChart from './BlockChart.vue';
import './block-panel.css';

const props = defineProps<{ id: string; title: string; request: string }>();
const client = useLiveClient();
const locale = useLocale();
const money = useBusinessMoney();
const block = shallowRef<BlockOut>();
const loading = shallowRef(true);
const failed = shallowRef(false);

async function calculate(): Promise<void> {
  loading.value = true;
  failed.value = false;
  try {
    block.value = await client.api.call('reports.block.recalculate', { id: props.id });
    failed.value = block.value.result?.status === 'failed';
  } catch (error) {
    console.warn(`reports: the Home's panel of block ${props.id} could not be calculated`, error);
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(calculate);

const view = computed(() => (block.value && !failed.value ? panelOf(block.value) : undefined));
const route = computed(() => (block.value && !failed.value ? `/reports/reports/${block.value.report_id}` : undefined));
const figure = computed(() => (view.value?.figure ? figureText(view.value.figure, locale.value, money.value) : null));
</script>

<template>
  <RouterLink
    v-if="route && view?.chart && view.view"
    :to="route"
    class="ep-stat-card ep-surface ep-stat-card--soft ep-stat-card--link block-panel"
    data-tone="1"
    data-testid="reports-block-panel"
  >
    <div class="ep-stat-card__head">
      <span class="ep-icon-tile ep-stat-card__icon"><HubIcon name="ion:bar-chart-outline" /></span>
      <span class="ep-stat-card__heading">
        <span class="ep-stat-card__label">{{ title }}</span>
        <span class="ep-stat-card__note">{{ request }}</span>
      </span>
      <HubIcon
        class="ep-stat-card__chevron"
        name="ion:chevron-forward-outline"
      />
    </div>
    <p
      v-if="figure"
      class="ep-stat-card__value"
      data-testid="reports-block-panel-figure"
    >
      {{ figure }}
    </p>
    <BlockChart
      class="block-panel__chart"
      :chart="view.chart"
      :kind="view.view"
      :label="request"
      :money="money"
    />
  </RouterLink>
  <StatCard
    v-else
    :label="title"
    :note="request"
    icon="ion:bar-chart-outline"
    :value="figure"
    :to="route"
    :loading="loading"
    :error="failed"
    :empty-label="$t('reports.panel.empty')"
    testid="reports-block-panel"
    @retry="calculate"
  />
</template>
