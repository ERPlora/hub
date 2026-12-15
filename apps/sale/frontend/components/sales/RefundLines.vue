<script setup lang="ts">
// «What goes back» in the Refund window (SALE-F31 step 3; the old `refund-lines`): the sale's lines, each
// with a checkbox and its amount. Marking one says it goes back with the money: all that is left of it
// to begin with; with two or more whole units left, «Units that go back» narrows it (1…left). A line
// partly returned says «<n> of <m> already returned», a measure with its unit («1 kg of 3 kg»); one returned whole says «Already returned» and
// cannot be marked. What is left of each line is the server's (`sale.refund.options`). A line a voucher
// paid (SALE-F32) says «Already paid · <voucher>» instead of its amount and, marked, that its session goes
// back to that voucher.
import { DecimalInput, serverWhole } from '@erplora/ui/components';
import { IonCheckbox } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useLocale, useT } from '../../composables/useT';
import { formatMoney, type Money, quantityWithUnit } from '../../lib/format';
import type { LineOption } from '../../operations/refunds';
import { milli, type Picked, wholeLeft } from './refund';

/** `money`: the sale's own currency, the one its lines were charged in. */
const props = defineProps<{ lines: readonly LineOption[]; money?: Money }>();

/** Units marked per line, in thousandths of a unit. */
const picked = defineModel<Picked>('picked', { required: true });
/** Some box of «Units that go back» holds no whole number: the refund waits until it does. */
const held = defineModel<boolean>('held', { default: false });

const locale = useLocale();
const t = useT();

const rows = computed(() =>
  props.lines.map((line) => {
    const left = milli(line.left);
    const returned = milli(line.returned);
    const units = picked.value[line.line_id] ?? 0;
    return {
      line,
      done: left <= 0,
      partly: left > 0 && returned > 0,
      returned: quantityWithUnit(line.returned, line.unit, locale.value),
      total: quantityWithUnit(line.quantity, line.unit, locale.value),
      amount: line.paid_by_voucher ? t('sale.refund.linePaidWithVoucher', { name: line.voucher_name }) : formatMoney(line.line_total, locale.value, props.money),
      marked: units > 0,
      whole: wholeLeft(line),
      units: String(Math.round(units / 1000)),
    };
  }),
);

/** Lines whose units, as typed, are no whole number: their box says so, and the line keeps the units it had. */
const notWhole = ref<Record<string, boolean>>({});

function sayNotWhole(line: LineOption, is: boolean): void {
  notWhole.value = { ...notWhole.value, [line.line_id]: is };
  held.value = Object.values(notWhole.value).some(Boolean);
}

function mark(line: LineOption, on: boolean): void {
  const next: Record<string, number> = { ...picked.value };
  if (on && milli(line.left) > 0) next[line.line_id] = milli(line.left);
  else delete next[line.line_id];
  picked.value = next;
  // Its units box starts again with all that is left, or is gone: what was typed in it holds the refund no more.
  sayNotWhole(line, false);
}

function setUnits(line: LineOption, typed: string): void {
  const most = wholeLeft(line);
  const units = serverWhole(typed);
  sayNotWhole(line, typeof units === 'string');
  if (!picked.value[line.line_id] || most < 1 || typeof units !== 'number') return;
  picked.value = { ...picked.value, [line.line_id]: Math.min(Math.max(1, units), most) * 1000 };
}
</script>

<template>
  <section
    class="sale-refund-lines"
    data-testid="refund-lines"
  >
    <div
      class="sale-refund-lines__title"
      data-testid="refund-lines-title"
    >
      {{ $t('sale.refund.linesTitle') }}
    </div>
    <p
      class="sale-refund-lines__hint"
      data-testid="refund-lines-hint"
    >
      {{ $t('sale.refund.linesHint') }}
    </p>
    <ul class="sale-refund-lines__list">
      <li
        v-for="row in rows"
        :key="row.line.line_id"
        class="sale-refund-lines__line"
        :data-testid="`refund-line-${row.line.line_id}`"
      >
        <div class="sale-refund-lines__main">
          <ion-checkbox
            :data-testid="`refund-line-check-${row.line.line_id}`"
            label-placement="end"
            justify="start"
            :checked="row.marked"
            :disabled="row.done"
            @ion-change="mark(row.line, $event.detail.checked === true)"
          >
            {{ row.line.name }}
          </ion-checkbox>
          <span
            :class="row.done ? 'sale-refund-lines__done' : row.line.paid_by_voucher ? 'sale-refund-lines__voucher' : 'sale-refund-lines__amount'"
            :data-testid="`refund-line-amount-${row.line.line_id}`"
          >{{ row.done ? $t('sale.refund.lineAlreadyReturned') : row.amount }}</span>
        </div>
        <span
          v-if="row.marked && row.line.paid_by_voucher"
          class="sale-refund-lines__session"
          :data-testid="`refund-line-session-${row.line.line_id}`"
        >{{ $t('sale.refund.sessionGoesBack', { name: row.line.voucher_name }) }}</span>
        <span
          v-if="row.partly"
          class="sale-refund-lines__done"
          :data-testid="`refund-line-partly-${row.line.line_id}`"
        >{{ $t('sale.refund.linePartlyReturned', { returned: row.returned, total: row.total }) }}</span>
        <DecimalInput
          v-if="row.marked && row.whole >= 2"
          whole
          class="sale-refund-lines__units"
          :testid="`refund-line-units-${row.line.line_id}`"
          :label="$t('sale.refund.lineUnits')"
          :model-value="row.units"
          :error-text="notWhole[row.line.line_id] ? $t('sale.refund.wholeUnits') : undefined"
          @update:model-value="setUnits(row.line, $event)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.sale-refund-lines__session {
  font-size: 0.85rem;
  color: var(--ion-color-success-shade, #1e8e3e);
}
.sale-refund-lines__title {
  font-weight: 600;
}
.sale-refund-lines__hint {
  margin: 0.25rem 0 0.5rem;
  color: var(--ion-color-medium-shade, #5f5f5f);
  font-size: 0.85rem;
}
.sale-refund-lines__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.4rem;
}
.sale-refund-lines__line {
  display: grid;
  gap: 0.3rem;
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--ion-border-color, #e0ddd4);
  border-radius: 10px;
}
.sale-refund-lines__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
/* A long line name wraps beside its amount instead of widening the window past a phone's edge: Ionic keeps the
   checkbox's label on one line. */
.sale-refund-lines__main ion-checkbox {
  min-width: 0;
}
.sale-refund-lines__main ion-checkbox::part(label) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.sale-refund-lines__amount {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* «Already paid · <voucher>»: a long name wraps instead of widening the window. */
.sale-refund-lines__voucher {
  min-width: 0;
  overflow-wrap: anywhere;
  text-align: right;
  color: var(--ion-color-success-shade, #1e8e3e);
  font-size: 0.85rem;
}
.sale-refund-lines__done {
  color: var(--ion-color-medium-shade, #5f5f5f);
  font-size: 0.85rem;
}
.sale-refund-lines__units {
  max-width: 12rem;
}
</style>
