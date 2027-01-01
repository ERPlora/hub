<script setup lang="ts">
// The «Tip» row Sales' charge sheet mounts between the amount and the tenders, because Tips declares it (TIP-F02,
// TIP-F04, SALE-F39): Sales mounts it by this file's name and its contract (lib/checkout/steps.ts of Sales), so renaming
// it or changing its props, its `update:added` or its `afterCharge` breaks the charge. With tips on, «No tip», the
// payment method's three suggestions with the tip each comes to (the server works them out on the payment's part of the
// sale before discounts), «Other amount» if the settings allow it, in the platform's money field, and, in cash, «Keep the
// change», there from the start so the keypad never moves and tappable once what was handed over leaves change; under
// them, who the tip is for, as the server will record it. Each payment of a split charge starts the row again. It is `ready` once they are read (or cannot be), so the sheet paints it whole with
// its tenders. Once the sale is charged it records the tip of each payment that carries one, with that payment's method,
// under the charge's attempt key and that payment's position: a retry records each once. In the sheet's one column
// (a phone, a tablet upright: up to 820 px wide) the options take one line that slides, so the keypad below stays whole
// above «Charge» on a low phone (hub#4516).
import { ChoiceButton, ChoiceGroup, InlineFeedback, MoneyInput, moneyFieldText, parseMoney } from '@erplora/ui/components';
import { ApiError, useLive, useLiveClient } from '@erplora/ui/sdk';
import { IonButton, IonNote, IonSpinner } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useMediaQuery } from '../../../../base/frontend/lib/media-query';
import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import type { Added, StepPart, StepProps } from '../../../sale/frontend/lib/checkout/steps';
import { useMoneyText } from '../../../sale/frontend/composables/useMoneyText';
import { useBusinessMoney } from '../../../sale/frontend/lib/format';
import type { SaleOut } from '../../../../frontend/generated/operation-types/sale';
import { afterMethod, type Choice, opening, type Rechosen } from '../lib/choice';
import type { SuggestedTipOut, SuggestionOut } from '../../../../frontend/generated/operation-types/tip';

const props = defineProps<StepProps>();
const emit = defineEmits<{ 'update:added': [added: Added]; ready: [] }>();

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();
const client = useLiveClient();
const oneColumn = useMediaQuery('(max-width: 820px)');

const read = useLive('tip.suggestion.get', () => ({
  method_id: props.method.id,
  total: props.total + props.discount,
  ...(props.staffId ? { staff_id: props.staffId } : {}),
}));
const fresh = computed<SuggestionOut | undefined>(() => (read.status.value === 'live' ? read.data.value : undefined));
const offered = computed(() => read.data.value);
const shown = computed(() => offered.value?.enabled !== false);
const loading = computed(() => offered.value === undefined && !read.error.value);
watch(loading, (now) => !now && emit('ready'), { immediate: true });

const choice = shallowRef<Choice>({ kind: 'none' });
const customText = shallowRef('');

// The choice is made on the suggestions read for a method; another method's arrive later, and then it is rechosen.
let chosenFor: { method: string; read: SuggestionOut } | null = null;
watch(
  fresh,
  (now) => {
    if (!now) return;
    if (chosenFor?.method !== props.method.id) apply(chosenFor ? afterMethod(choice.value, chosenFor.read, now) : { choice: opening(now) });
    chosenFor = { method: props.method.id, read: now };
  },
  { immediate: true },
);

function apply(next: Rechosen): void {
  choice.value = next.choice;
  if (next.custom !== undefined) customText.value = moneyFieldText(next.custom, locale.value, business.value);
}

// Another payment of a split charge: the row starts again, as it opens.
watch(
  () => props.payment,
  () => {
    customText.value = '';
    if (offered.value) apply({ choice: opening(offered.value) });
  },
);

/** What cash handed over leaves over what the payment pays: all of it is the tip with «Keep the change». */
const change = computed(() => Math.max(0, props.tendered - props.total));

const custom = computed(() => parseMoney(customText.value, { money: business.value }));
const amount = computed(() => {
  const now = choice.value;
  if (!shown.value || now.kind === 'none') return 0;
  if (now.kind === 'suggestion') return offered.value?.suggestions[now.index]?.amount ?? 0;
  if (now.kind === 'change') return change.value;
  return custom.value.ok ? (custom.value.cents ?? 0) : 0;
});
const issue = computed(() => (choice.value.kind === 'custom' && !custom.value.ok ? t('tip.step.invalid') : ''));
const recipient = computed(() => {
  const name = offered.value?.member_name;
  return name ? t('tip.step.for', { name }) : t('tip.list.unassigned');
});

watch(
  [amount, issue, locale],
  () => emit('update:added', { amount: amount.value, label: t('tip.step.label'), issue: issue.value }),
  { immediate: true },
);

const money = useMoneyText();
const percent = (value: number): string => new Intl.NumberFormat(locale.value, { style: 'percent' }).format(value / 100);
const pressed = (kind: Choice['kind'], index?: number): boolean =>
  choice.value.kind === kind && (kind !== 'suggestion' || (choice.value as { index: number }).index === index);

function pick(next: Choice): void {
  choice.value = next;
  // «Keep the change» is only this method's: its suggestions arriving after the tap do not choose again. A suggestion
  // tapped then was made on the list still in view, and is rechosen with the method's own.
  if (chosenFor && next.kind === 'change') chosenFor = { ...chosenFor, method: props.method.id };
}

/** «5 % · 0,50 €», or the amount alone when it is one. */
function nameOf(suggestion: SuggestedTipOut): string {
  return suggestion.percent === null ? money(suggestion.amount) : `${percent(suggestion.percent)} · ${money(suggestion.amount)}`;
}

/** Records the tip of each payment of `sale` that carries one (`parts`), charged under `attemptKey`; throws with what to
 *  say when one is not saved. */
async function afterCharge(sale: SaleOut, attemptKey: string, parts: readonly StepPart[]): Promise<void> {
  try {
    await Promise.all(
      parts.map((part) =>
        client.api.call('tip.tip.add', {
          sale_id: sale.id,
          method_id: part.method_id,
          amount: part.amount,
          attempt_key: `${attemptKey}:${part.position}`,
        }),
      ),
    );
  } catch (error) {
    // A refusal says why in the server's words; a lost answer, only that it was not saved (the retry is safe).
    const why = error instanceof ApiError && error.status >= 400 && error.status < 500 ? ` ${error.message}` : '';
    throw new Error(`${t('tip.step.notSaved')}${why}`, { cause: error });
  }
}

defineExpose({ afterCharge });
</script>

<template>
  <section
    v-if="shown"
    data-testid="tip-step"
    :aria-label="$t('tip.step.title')"
  >
    <p
      v-if="loading"
      role="status"
      data-testid="tip-step-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('tip.step.loading') }}
    </p>
    <InlineFeedback
      v-else-if="read.error.value && !offered"
      tone="danger"
      data-testid="tip-step-error"
    >
      {{ read.error.value.message }}
      <template #actions>
        <ion-button
          fill="clear"
          size="small"
          data-testid="tip-step-retry"
          @click="read.refresh()"
        >
          {{ $t('tip.step.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <ChoiceGroup
      v-else-if="offered"
      :label="$t('tip.step.title')"
      :slide="oneColumn"
    >
      <ChoiceButton
        data-testid="tip-step-none"
        :pressed="pressed('none')"
        :disabled="locked"
        @click="pick({ kind: 'none' })"
      >
        {{ $t('tip.step.none') }}
      </ChoiceButton>
      <ChoiceButton
        v-for="(suggestion, index) in offered.suggestions"
        :key="index"
        :data-testid="`tip-step-suggestion-${index}`"
        :pressed="pressed('suggestion', index)"
        :disabled="locked"
        @click="pick({ kind: 'suggestion', index })"
      >
        {{ nameOf(suggestion) }}
      </ChoiceButton>
      <ChoiceButton
        v-if="offered.allow_custom"
        data-testid="tip-step-custom"
        :pressed="pressed('custom')"
        :disabled="locked"
        @click="pick({ kind: 'custom' })"
      >
        {{ $t('tip.step.custom') }}
      </ChoiceButton>
      <ChoiceButton
        v-if="method.requires_change"
        data-testid="tip-step-change"
        :pressed="pressed('change')"
        :disabled="locked || (change === 0 && choice.kind !== 'change')"
        @click="pick({ kind: 'change' })"
      >
        {{ $t('tip.step.keepChange') }}
      </ChoiceButton>
      <template #below>
        <MoneyInput
          v-if="choice.kind === 'custom'"
          v-model="customText"
          testid="tip-step-amount"
          :label="$t('tip.step.amount')"
          :money="business"
          :show-error="!!issue"
          :disabled="locked"
        />
        <ion-note data-testid="tip-step-for">
          {{ recipient }}
        </ion-note>
      </template>
    </ChoiceGroup>
  </section>
</template>
