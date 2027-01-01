<script setup lang="ts">
// Tips → My tips (TIP-F14, TIP-F03, TIP-F07): the caller's own tips of today and of the week, from Monday, live
// (`tip.report.mine`), what was paid to them and what is still owed to them, «Record tip» of a sale already
// charged and «Declare shift tips». Nothing of managing the tips is here: whoever only records tips opens this screen
// alone.
import { EmptyState, InlineFeedback, StatCard, type StatCardTone } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage, TopbarButton, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import ListNotices, { blockingError } from '../../../sale/frontend/components/backoffice/ListNotices.vue';
import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { formatDay, formatMoney } from '../../../sale/frontend/lib/format';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import DeclareTipsModal from '../components/DeclareTipsModal.vue';
import TipFigures from '../components/TipFigures.vue';
import TipFormModal from '../components/TipFormModal.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

/** The refusal of a user with no record of the team: nothing to retry until a manager links one. */
const UNLINKED = 'tip.member_not_linked';

const PAYOUTS: readonly { id: 'paid' | 'pending'; icon: string; tone: StatCardTone }[] = [
  { id: 'paid', icon: 'ion:checkmark-done-outline', tone: 5 },
  { id: 'pending', icon: 'ion:time-outline', tone: 6 },
];

const tabs = useAppTabs('tip');
const session = useSession();
const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const { data, status, error, refresh } = useLive('tip.report.mine', {});
const recording = shallowRef(false);
const declaring = shallowRef(false);

const blocked = computed(() => blockingError(error.value));
const unlinked = computed(() => error.value?.code === UNLINKED);
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && !blocked.value);
const empty = computed(() => data.value?.week.count === 0);
const canRecord = computed(() => session.can('tip.add_tip') && !blocked.value);
const canDeclare = computed(() => canRecord.value && !unlinked.value);
const payouts = computed(() => {
  const mine = data.value;
  if (!mine || (mine.paid === 0 && mine.pending === 0)) return [];
  return PAYOUTS.map(({ id, icon, tone }) => ({
    id,
    icon,
    tone,
    label: t(`tip.mine.${id}`),
    value: formatMoney(mine[id], locale.value, money.value),
  }));
});
const weekHeading = computed(() =>
  data.value ? t('tip.mine.week', { day: formatDay(data.value.week_from, locale.value, 'UTC') }) : t('tip.mine.thisWeek'),
);
</script>

<template>
  <AppPage
    :title="$t('tip.title')"
    :tabs="tabs"
    :tabs-label="$t('tip.tabs.label')"
  >
    <template #actions>
      <TopbarButton
        v-if="canRecord"
        data-testid="tip-mine-record"
        icon="ion:add-outline"
        :label="$t('tip.form.title')"
        @press="recording = true"
      />
      <TopbarButton
        v-if="canDeclare"
        data-testid="tip-mine-declare"
        icon="ion:cash-outline"
        show-label
        :label="$t('tip.declare.title')"
        @press="declaring = true"
      />
    </template>
    <ListNotices
      testid="tip-mine"
      :status="status"
      :error="error"
    />
    <InlineFeedback
      v-if="unlinked"
      tone="warning"
      data-testid="tip-mine-unlinked"
      :heading="error?.message"
    />
    <InlineFeedback
      v-else-if="failed"
      tone="danger"
      data-testid="tip-mine-error"
      :heading="$t('tip.mine.loadError')"
    >
      {{ error?.message }}
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="tip-mine-retry"
          @click="refresh()"
        >
          {{ $t('tip.mine.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <template v-else-if="!blocked">
      <EmptyState
        v-if="empty"
        data-testid="tip-mine-empty"
        icon="wallet-outline"
        :heading="$t('tip.mine.empty')"
        :message="$t('tip.mine.emptyMessage')"
      />
      <template v-else>
        <h2
          class="ion-no-margin ion-margin-bottom"
          data-testid="tip-mine-day-heading"
        >
          {{ $t('tip.mine.today') }}
        </h2>
        <TipFigures
          class="ion-margin-bottom"
          testid="tip-mine-day"
          :figures="data?.day"
        />
        <h2
          class="ion-no-margin ion-margin-bottom"
          data-testid="tip-mine-week-heading"
        >
          {{ weekHeading }}
        </h2>
        <TipFigures
          testid="tip-mine-week"
          :figures="data?.week"
        />
      </template>
      <template v-if="payouts.length">
        <h2
          class="ion-no-margin ion-margin-vertical"
          data-testid="tip-mine-payouts-heading"
        >
          {{ $t('tip.mine.payouts') }}
        </h2>
        <div
          class="ep-stat-grid"
          data-testid="tip-mine-payouts"
        >
          <StatCard
            v-for="card in payouts"
            :key="card.id"
            :label="card.label"
            :value="card.value"
            :icon="card.icon"
            :tone="card.tone"
            :testid="`tip-mine-${card.id}`"
          />
        </div>
      </template>
    </template>
    <TipFormModal v-model:open="recording" />
    <DeclareTipsModal v-model:open="declaring" />
  </AppPage>
</template>
