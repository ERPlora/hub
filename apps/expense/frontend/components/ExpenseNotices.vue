<script setup lang="ts">
import { InlineFeedback, TextWithCodes } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import UpgradePlanLink from '../../../../base/frontend/components/UpgradePlanLink.vue';
import type { ReadingFailure } from '../operations/expense';
import type { ExpenseDetail } from '../operations/expense';

const props = defineProps<{ expense: ExpenseDetail; /** The person only looks: a notice says what happened, not what to do. */ readonly?: boolean }>();
const emit = defineEmits<{ readAgain: [] }>();
const { locale } = useBaseI18n();
const money = useBusinessMoney();
// Why the reading failed only matters while the expense waits to be filled in and confirmed.
const failure = computed(() => props.expense.status === 'to_review' ? props.expense.reading_failure : '');
const canRetry = computed(() => failure.value === 'quota' || failure.value === 'unavailable');
const headings: Record<Exclude<ReadingFailure, ''>, string> = {
  quota: 'expense.notices.quota',
  unsupported: 'expense.notices.unsupported',
  too_large: 'expense.notices.tooLarge',
  unreadable: 'expense.notices.unreadable',
  unavailable: 'expense.notices.unavailable',
};
</script>

<template>
  <div class="expense-notices">
    <InlineFeedback
      v-if="expense.status === 'reading'"
      tone="info"
      :heading="$t('expense.notices.reading')"
    />
    <InlineFeedback
      v-if="expense.no_data"
      tone="info"
      data-testid="expense-nothing-found"
      :heading="$t('expense.notices.nothingFound')"
    >
      <template
        v-if="!readonly"
        #default
      >
        {{ $t('expense.notices.fillByHand') }}
      </template>
    </InlineFeedback>
    <InlineFeedback
      v-if="expense.document_currency"
      tone="info"
      data-testid="expense-document-currency"
      :heading="$t('expense.notices.otherCurrency', { currency: expense.document_currency })"
    >
      <template
        v-if="!readonly"
        #default
      >
        {{ $t('expense.notices.inBusinessCurrency', { currency: money?.currency ?? '—' }) }}
      </template>
    </InlineFeedback>
    <InlineFeedback
      v-if="failure"
      :tone="failure === 'quota' || failure === 'unavailable' ? 'warning' : 'danger'"
      :heading="$t(headings[failure])"
      role="alert"
    >
      <template
        v-if="!readonly"
        #default
      >
        {{ $t('expense.notices.manual') }}
      </template>
      <template
        v-if="!readonly"
        #actions
      >
        <ion-button
          v-if="canRetry"
          fill="clear"
          data-testid="expense-read-again"
          :aria-label="$t('expense.notices.readAgain')"
          :title="$t('expense.notices.readAgain')"
          @click="emit('readAgain')"
        >
          <HubIcon
            slot="icon-only"
            name="ion:refresh-outline"
          />
        </ion-button>
        <UpgradePlanLink
          v-if="failure === 'quota'"
          data-testid="expense-view-plans"
        >
          {{ $t('expense.notices.viewPlans') }}
        </UpgradePlanLink>
      </template>
    </InlineFeedback>
    <InlineFeedback
      v-if="expense.possible_duplicate"
      tone="warning"
      :heading="$t('expense.notices.duplicate')"
      role="alert"
    >
      <template v-if="!readonly">
        {{ $t('expense.notices.duplicateBody') }}
      </template>
      <ul class="expense-notices__duplicates">
        <li
          v-for="duplicate in expense.duplicates"
          :key="duplicate.id"
        >
          <RouterLink
            :to="`/expense/expenses/${duplicate.id}`"
            :data-testid="`expense-duplicate-${duplicate.id}`"
          >
            <TextWithCodes :text="`${duplicate.supplier_name} ${duplicate.number} · ${formatMoney(duplicate.total, locale, money)}`" />
          </RouterLink>
        </li>
      </ul>
    </InlineFeedback>
  </div>
</template>

<style scoped>
.expense-notices {
  display: grid;
  gap: 10px;
  margin-bottom: 12px;
}
.expense-notices__duplicates {
  display: grid;
  gap: 4px;
  margin: 8px 0 0;
  padding-inline-start: 20px;
}
</style>
