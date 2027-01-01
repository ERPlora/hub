<script setup lang="ts">
import { InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSkeletonText } from '@ionic/vue';
import { useRouter } from 'vue-router';

import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { REVIEW_QUEUE } from '../lib/report';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const { locale } = useBaseI18n();
const money = useBusinessMoney();
const zone = useBusinessZone();
const router = useRouter();
const queue = useLive('expense.expense.list', REVIEW_QUEUE);
const arrived = (value: string) => formatMoment(value, locale.value, { timeZone: zone.value })?.text ?? '—';
</script>

<template>
  <ion-skeleton-text
    v-if="!queue.data.value && queue.pending.value"
    animated
    class="expense-report-rows__bone"
  />
  <InlineFeedback
    v-else-if="readFailed(queue.status.value, queue.error.value, queue.data.value !== undefined)"
    tone="danger"
    :heading="$t('expense.list.loadError')"
  >
    {{ queue.error.value?.message }}
    <template #actions>
      <ion-button
        fill="clear"
        data-testid="expense-review-retry"
        @click="queue.refresh()"
      >
        {{ $t('expense.live.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <p
    v-else-if="!queue.data.value?.rows.length"
    class="expense-report-rows__empty"
  >
    {{ $t('expense.report.nothingToReview') }}
  </p>
  <ion-list
    v-else
    class="expense-report-rows"
    lines="full"
  >
    <ion-item
      v-for="row in queue.data.value.rows"
      :key="row.id"
      button
      :data-testid="`expense-review-${row.id}`"
      @click="router.push(`/expense/expenses/${row.id}`)"
    >
      <ion-label>
        <h3>{{ row.supplier_name || row.file_name }}</h3>
        <p>
          <span>{{ $t('expense.report.uploaded', { when: arrived(row.created_at) }) }}</span>
          <StatusPill
            v-if="row.no_data"
            :label="$t('expense.list.noData')"
            tone="warning"
            icon="ion:warning-outline"
          />
        </p>
      </ion-label>
      <ion-note
        v-if="row.total"
        slot="end"
        class="expense-report-rows__amount"
      >
        {{ formatMoney(row.total, locale, money) }}
      </ion-note>
    </ion-item>
  </ion-list>
</template>

<style src="./report-rows.css"></style>
