<script setup lang="ts">
// The body of «Close session · S-…» (CASH_REGISTER-F07, F08, F09; the old dashboard's close panel). It only
// exists while the window is open, so it only reads then: the session (its expected cash, which the server
// leaves empty when a blind count hides it from this person), its counts (the counted cash starts from the
// last CLOSING count — counting the same drawer twice is how a fake difference is made; never an opening
// one) and, for the shift review, Sales' open checks, the kitchen tickets not served yet (Kitchen's
// `kitchen.ticket.board`, KITCHEN-F31) and the prints that did not come out (Printing's queue). An app that
// is off in this hub has nothing pending; a reading refused makes the review incomplete. The expected and
// the difference follow what is typed. The counted cash is always asked for, in the platform's money field
// (`MoneyInput`), read with its `parseMoney` as every amount of the Hub (hub#1160). With something pending the
// first press warns, the second closes («Close anyway»): it warns, it never prevents. «Close session» waits in grey
// until the business has answered its money, in which the count is written and read (hub#921), and says so with
// «Retry» if that read fails (hub#938). Success says the three figures and tells the window. What another app records
// (tips, CASH_REGISTER-F18) is said before the expected, in the lines the detail names it with.
import { InlineFeedback, MoneyInput, moneyFieldText, parseMoney, useFormRefusal } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSpinner } from '@ionic/vue';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';
import { useLocale, useT } from '../composables/useT';
import { formatMoney, formatSignedMoney, useBusinessMoney } from '../lib/money';
import { refusal } from '../lib/refusal';
import { appLineItems } from '../lib/summary';
import FigureList from './FigureList.vue';
import ShiftReview from './ShiftReview.vue';

const props = defineProps<{ session: { id: string; number: string } }>();
const emit = defineEmits<{ closed: []; cancel: [] }>();

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();
const detail = useLive('cash_register.session.get', () => ({ session_id: props.session.id }));
const counts = useLive('cash_register.count.list', () => ({ session_id: props.session.id, limit: 20 }));
const checks = useLive('sale.order.list', { status: 'open', limit: 20 });
const kitchen = useLive('kitchen.ticket.board', {});
const prints = useLive('printing.job.summary', {});
const command = useCommand('cash_register.session.close');

const counted = shallowRef('');
const notes = shallowRef('');
const touched = shallowRef(false);
/** «Close session» was pressed: the counted cash says what is wrong with it even if it was never left. */
const tried = ref(false);
/** «Close session» was pressed with the counted cash empty: said under the field, nothing is sent. */
const missing = ref(false);
const acknowledged = shallowRef(false);

// The last closing count seeds the field while the person has not typed anything, written in the business's money
// once it has answered (before it, 1500 yen would be written «15.00»; hub#921).
/** The last closing count, written in the business's money; `null` until both have answered. */
const seed = computed(() => {
  const last = counts.data.value?.rows?.find((count) => count.type === 'closing');
  const money = business.value;
  return last && money ? moneyFieldText(last.total, locale.value, money) : null;
});
watch(
  seed,
  (text) => {
    if (text !== null && !touched.value) counted.value = text;
  },
  { immediate: true },
);

function type(value: string): void {
  touched.value = true;
  missing.value = false;
  counted.value = value;
}

const expected = computed(() => detail.data.value?.summary.expected_cash ?? null);
/** What is typed, read in the business's money; nothing until it has answered. */
const read = computed(() => (business.value ? parseMoney(counted.value, { money: business.value }) : null));
const difference = computed(() => (expected.value !== null && read.value?.ok && read.value.cents !== null ? read.value.cents - expected.value : null));
const appLines = computed(() => appLineItems(detail.data.value?.summary.app_lines, locale.value, business.value));
const figures = computed(() => [
  { key: 'expected', label: t('cash_register.close.expected'), value: formatMoney(expected.value, locale.value, business.value) },
  { key: 'difference', label: t('cash_register.close.difference'), value: formatSignedMoney(difference.value, locale.value, business.value) },
]);

/** A reading of the review: answered, refused (the review is incomplete), off in this hub (nothing pending)
 *  or still on its way. */
function reading<T>(live: { data: { value: T | undefined }; error: { value: { code: string } | null } }) {
  const error = live.error.value;
  const off = error?.code === 'app_inactive';
  return { answer: off ? undefined : live.data.value, failed: !!error && !off, waiting: !error && live.data.value === undefined };
}

const review = computed(() => {
  const open = reading(checks);
  const board = reading(kitchen);
  const queue = reading(prints);
  const tickets = [...(board.answer?.cooking ?? []), ...(board.answer?.ready ?? [])];
  const stuck = (queue.answer?.usages ?? []).filter((row) => row.pending + row.failed > 0);
  return {
    checking: open.waiting || board.waiting || queue.waiting,
    incomplete: open.failed || board.failed || queue.failed,
    openChecks: open.answer?.total ?? 0,
    labels: (open.answer?.rows ?? []).map((order) => order.label).filter((label) => !!label),
    unserved: (board.answer?.cooking_count ?? 0) + (board.answer?.ready_count ?? 0),
    unservedLabels: tickets.map((ticket) => ticket.label || `#${ticket.short_number}`),
    prints: stuck.reduce((sum, row) => sum + row.pending + row.failed, 0),
    printUsages: stuck.map((row) => row.usage),
  };
});
/** Something is still open at the close: the first press only warns. */
const pending = computed(() => review.value.openChecks + review.value.unserved + review.value.prints > 0);

const error = computed(() => refusal(command.error.value, t('cash_register.close.failed')));
/** The server's reason under the counted cash goes as soon as it is typed again; the notice above it too, when it only
 *  points at that field. */
const { fieldErrors, showsError } = useFormRefusal(useTemplateRef('body'), error);
const countedError = computed(() => fieldErrors.value.closing_balance ?? (missing.value ? t('cash_register.close.countedRequired') : undefined));

async function confirm(): Promise<void> {
  // No count is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#921).
  tried.value = true;
  const money = business.value;
  if (!money) return;
  const value = parseMoney(counted.value, { money });
  if (!value.ok) return; // The field says why.
  missing.value = value.cents === null;
  if (value.cents === null) return;
  if (pending.value && !acknowledged.value) {
    acknowledged.value = true;
    return;
  }
  let closed;
  try {
    closed = await command.run({ session_id: props.session.id, closing_balance: value.cents, closing_notes: notes.value.trim() });
  } catch {
    return; // The form shows `command.error`.
  }
  toastSuccess(
    t('cash_register.close.done', {
      number: closed.number,
      expected: formatMoney(closed.expected_balance, locale.value, money),
      counted: formatMoney(closed.closing_balance, locale.value, money),
      difference: formatSignedMoney(closed.difference, locale.value, money),
    }),
  );
  emit('closed');
}

// The body only exists while the window is open: as it opened is the cash the last count left and no notes. Its
// question goes to the window (`canDismiss`), which asks it on its ways out and on this «Cancel» (hub#1234).
const canDismiss = useUnsavedForm(
  'cash-register-close-notes',
  () => ({ counted: counted.value, notes: notes.value }),
  () => ({ counted: seed.value ?? '', notes: '' }),
);

defineExpose({ confirm, canDismiss });
</script>

<template>
  <div
    ref="body"
    class="cash-close"
  >
    <ShiftReview
      v-bind="review"
      :acknowledged="acknowledged"
    />
    <FigureList
      v-if="appLines.length"
      :items="appLines"
      testid="cash-register-close-app-lines"
    />
    <FigureList
      v-if="expected !== null"
      :items="figures"
      testid="cash-register-close-expected"
    />
    <MoneyInput
      :model-value="counted"
      testid="cash-register-close-counted"
      :label="$t('cash_register.close.counted')"
      :money="business"
      :error-text="countedError"
      :show-error="tried"
      @update:model-value="type"
    />
    <ion-input
      data-testid="cash-register-close-notes"
      :label="$t('cash_register.close.notes')"
      label-placement="stacked"
      fill="outline"
      mode="md"
      :maxlength="1000"
      :value="notes"
      @ion-input="notes = String($event.detail.value ?? '')"
    />
    <BusinessMoneyError />
    <InlineFeedback
      v-if="error && showsError"
      tone="danger"
      icon="alert-circle-outline"
      data-testid="cash-register-close-error"
    >
      {{ error.message }}
    </InlineFeedback>
    <div class="cash-close__actions">
      <ion-button
        fill="outline"
        data-testid="cash-register-close-cancel"
        :disabled="command.pending.value"
        @click="emit('cancel')"
      >
        {{ $t('cash_register.close.cancel') }}
      </ion-button>
      <ion-button
        color="danger"
        data-testid="cash-register-close-submit"
        :disabled="command.pending.value || !business"
        @click="confirm"
      >
        <ion-spinner
          v-if="command.pending.value"
          slot="start"
          name="crescent"
        />
        {{ acknowledged ? $t('cash_register.close.anyway') : $t('cash_register.close.submit') }}
      </ion-button>
    </div>
  </div>
</template>

<style scoped>
.cash-close {
  display: grid;
  gap: 0.85rem;
}
.cash-close__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
.cash-close__actions ion-button {
  min-height: 44px;
  margin: 0;
}
</style>
