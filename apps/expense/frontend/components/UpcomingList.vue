<script setup lang="ts">
import { InlineFeedback, StatusPill, TextWithCodes } from '@erplora/ui/components';
import { IonButton, IonItem, IonLabel, IonList, IonNote, IonSkeletonText } from '@ionic/vue';
import { useRouter } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { BreakdownOut } from '../../../../frontend/generated/operation-types/expense';

defineProps<{ rows: BreakdownOut['upcoming']; loading?: boolean; error?: boolean }>();
const emit = defineEmits<{ retry: [] }>();
const { locale } = useBaseI18n();
const money = useBusinessMoney();
const router = useRouter();
const amount = (value: number | null) => (value === null ? '—' : formatMoney(value, locale.value, money.value));
</script>

<template>
  <ion-skeleton-text
    v-if="loading"
    animated
    class="expense-report-rows__bone"
  />
  <InlineFeedback
    v-else-if="error"
    tone="danger"
  >
    {{ $t('expense.balance.loadError') }}
    <template #actions>
      <ion-button
        fill="clear"
        data-testid="expense-due-retry"
        @click="emit('retry')"
      >
        {{ $t('expense.live.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <p
    v-else-if="!rows.length"
    class="expense-report-rows__empty"
  >
    {{ $t('expense.balance.noUpcoming') }}
  </p>
  <ion-list
    v-else
    class="expense-report-rows"
    lines="full"
  >
    <ion-item
      v-for="row in rows"
      :key="row.id"
      button
      :detail="false"
      :data-testid="`expense-due-${row.id}`"
      @click="router.push(`/expense/expenses/${row.id}`)"
    >
      <ion-label>
        <h3>{{ row.supplier_name }}</h3>
        <p>
          <span><TextWithCodes :text="`${row.number} · ${formatDate(row.due_date, locale)}`" /></span>
          <StatusPill
            v-if="row.overdue"
            :label="$t('expense.balance.overdue')"
            tone="danger"
            icon="ion:alert-circle-outline"
          />
        </p>
      </ion-label>
      <ion-note
        slot="end"
        class="expense-report-rows__amount"
      >
        {{ amount(row.total) }}
      </ion-note>
    </ion-item>
  </ion-list>
</template>

<style src="./report-rows.css"></style>
