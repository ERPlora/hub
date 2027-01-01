<script setup lang="ts">
// One row of the sheet's table, written where it prints: an item (description, quantity, price without tax, rate and
// its amount, which the sheet computes), a section's title or a note across the table. Its handle and «⋮» sit in its own
// columns; once the quote can no longer change it reads as the paper prints it.
import { computed } from 'vue';

import { useLocale } from '../composables/useT';
import { centsFromAmount, formatMoney, type Money } from '../lib/format';
import { type DraftLine, edited, rateText } from './lines';
import SheetTools from './SheetTools.vue';

const props = defineProps<{
  line: DraftLine;
  /** Its base as the sheet computes it; none while it cannot be read. */
  base?: number;
  money?: Money;
  readonly: boolean;
  error?: string;
  /** What its handle and «⋮» call it. */
  name: string;
  first: boolean;
  last: boolean;
  lifted: boolean;
  /** The keyboard is moving it: its handle keeps the focus. */
  held?: boolean;
  /** Its place in the table: a held row's handle takes the focus back after each move. */
  place: number;
  /** Its hooks, `sheet-row-<uid>` unless said. */
  testid?: string;
}>();

const emit = defineEmits<{
  'update:line': [line: DraftLine];
  act: [id: 'up' | 'down' | 'duplicate' | 'remove'];
  keydown: [event: KeyboardEvent];
  blur: [];
}>();

const locale = useLocale();
const hook = computed(() => props.testid ?? `sheet-row-${props.line.uid}`);
const amount = computed(() => (props.base === undefined ? '' : formatMoney(props.base, locale.value, props.money)));
const price = computed(() => {
  const cents = centsFromAmount(props.line.price, props.money);
  return cents === undefined ? props.line.price : formatMoney(cents, locale.value, props.money);
});
const rate = computed(() => rateText(props.line, locale.value));
const label = computed(() => (props.line.kind === 'item' ? 'invoice.sheet.rows.description' : `invoice.sheet.rows.${props.line.kind}`));

function set(field: 'description' | 'quantity' | 'price' | 'taxRate', event: Event): void {
  emit('update:line', edited(props.line, field, (event.target as HTMLInputElement).value));
}
</script>

<template>
  <div
    class="sheet-row"
    :class="[`sheet-row--${line.kind}`, { 'sheet-row--edit': !readonly, 'sheet-row--lifted': lifted }]"
    :data-testid="hook"
  >
    <SheetTools
      v-if="!readonly"
      :name="name"
      :testid="hook"
      :first="first"
      :last="last"
      :lifted="lifted"
      :held="held"
      :place="place"
      @act="emit('act', $event)"
      @keydown="emit('keydown', $event)"
      @blur="emit('blur')"
    />
    <template v-if="readonly">
      <span class="sheet-row__description">{{ line.description }}</span>
      <template v-if="line.kind === 'item'">
        <span class="sheet-row__qty">{{ line.quantity }}</span>
        <span class="sheet-row__price">{{ price }}</span>
        <span class="sheet-row__rate">{{ rate }}</span>
        <span class="sheet-row__amount">{{ amount }}</span>
      </template>
    </template>
    <template v-else>
      <textarea
        class="sheet-cell sheet-row__description"
        rows="1"
        maxlength="255"
        :value="line.description"
        :aria-label="$t(label)"
        :placeholder="$t(label)"
        :aria-invalid="error ? 'true' : 'false'"
        :data-testid="`${hook}-description`"
        @input="set('description', $event)"
      />
      <template v-if="line.kind === 'item'">
        <input
          class="sheet-cell sheet-row__qty"
          inputmode="decimal"
          :value="line.quantity"
          :aria-label="$t('invoice.sheet.columns.qty')"
          :data-testid="`${hook}-qty`"
          @input="set('quantity', $event)"
        >
        <span
          class="sheet-row__times"
          aria-hidden="true"
        >×</span>
        <input
          class="sheet-cell sheet-row__price"
          inputmode="decimal"
          :value="line.price"
          :aria-label="$t('invoice.sheet.columns.price')"
          :data-testid="`${hook}-price`"
          @input="set('price', $event)"
        >
        <input
          class="sheet-cell sheet-row__rate"
          inputmode="decimal"
          :value="line.taxRate"
          :aria-label="$t('invoice.sheet.columns.rate')"
          :data-testid="`${hook}-rate`"
          @input="set('taxRate', $event)"
        >
        <span
          class="sheet-row__amount"
          :data-testid="`${hook}-amount`"
        >{{ amount }}</span>
      </template>
    </template>
    <p
      v-if="error"
      class="sheet-error sheet-row__error"
      :data-testid="`${hook}-error`"
    >
      {{ error }}
    </p>
  </div>
</template>
