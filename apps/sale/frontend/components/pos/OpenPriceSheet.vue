<script setup lang="ts">
// The open-price sheet (SALE-F09): the amount typed on the keypad, big on top; «Section (VAT)» with
// the business's departments (or Taxes' categories without any); «Add <amount>», which waits for the amount and for the
// business's money (hub#921: the amount is read in it, never before it answers; if that read fails it says so with
// «Retry», hub#938). Without a section it says «Choose the section» and, pressed, rings the sections and brings them
// into view, as the till's other choosing sheets do. It hands the line up in cents with its department (or tax category); the server names the line
// after it and the page writes it. A refusal (the permission, a department gone) is read here, over the button. Opens
// blank, and an amount typed or a section picked and not added asks «Discard changes?» before the sheet closes.
import { shallowRef, useTemplateRef, watch } from 'vue';

import BusinessMoneyError from '../../../../../base/frontend/components/BusinessMoneyError.vue';
import { useUnsavedFormOnOpen } from '../../../../../base/frontend/lib/unsaved-changes';
import type { OpenLineIn } from '../../../../../frontend/generated/operation-types/sale';
import { useTaxName } from '../../../../tax/frontend/composables/useTaxName';
import { useKeypadAmount } from '../../composables/pos/useKeypadAmount';
import { moneyDecimals } from '../../lib/format';
import { bringPointedIntoView } from '../../lib/pointedIntoView';
import DepartmentPicker, { type OpenPriceChoice } from './DepartmentPicker.vue';
import PosNumpad from './PosNumpad.vue';
import PosSheet from './PosSheet.vue';
import PosSheetConfirm from './PosSheetConfirm.vue';
import PosSheetRefusal from './PosSheetRefusal.vue';

defineProps<{ pending: boolean; error: string | null }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ add: [line: Pick<OpenLineIn, 'unit_price' | 'department_id' | 'tax_category_key'>] }>();

const taxName = useTaxName();
const typed = shallowRef('');
/** «Add» hands up `cents`, 0 until the business answers its money (so it waits in grey); `amount` is the figure. */
const { business, cents, shown: amount } = useKeypadAmount(typed);
const choice = shallowRef<OpenPriceChoice | null>(null);
const pointed = shallowRef(false);
const sections = useTemplateRef<HTMLElement>('sections');

watch(open, (isOpen) => {
  if (!isOpen) return;
  typed.value = '';
  choice.value = null;
});
watch([open, choice], () => (pointed.value = false));

const canDismiss = useUnsavedFormOnOpen('pos-open-price', () => ({ typed: typed.value, choice: choice.value }), open);

function add(): void {
  const chosen = choice.value;
  if (!chosen) {
    pointed.value = true;
    void bringPointedIntoView(sections.value);
    return;
  }
  if (cents.value <= 0) return;
  const charged = chosen.kind === 'department' ? { department_id: chosen.id } : { tax_category_key: chosen.key };
  emit('add', { unit_price: cents.value, ...charged });
}
</script>

<template>
  <PosSheet
    v-model:open="open"
    :title="$t('sale.pos.openPrice')"
    testid="pos-open-price"
    :can-dismiss="canDismiss"
  >
    <template #top>
      <p
        class="pos-sheet-figure"
        data-testid="pos-open-price-amount"
      >
        {{ amount }}
      </p>
    </template>
    <PosNumpad
      v-model="typed"
      :decimals="moneyDecimals(business)"
    />
    <p
      class="pos-sheet-label"
      data-testid="pos-open-price-department-label"
    >
      {{ $t('sale.pos.department', { tax: taxName }) }}
    </p>
    <div ref="sections">
      <DepartmentPicker
        v-model="choice"
        :pointed="pointed"
      />
    </div>
    <template #foot>
      <div class="pos-sheet-foot">
        <BusinessMoneyError />
        <PosSheetRefusal
          :error="error"
          testid="pos-open-price-error"
          :holds="{ typed, choice }"
        />
        <PosSheetConfirm
          testid="pos-open-price-add"
          :waiting="!choice"
          :disabled="cents <= 0 || pending"
          @press="add"
        >
          {{ choice ? $t('sale.pos.addAmount', { amount }) : $t('sale.pos.chooseSection') }}
        </PosSheetConfirm>
      </div>
    </template>
  </PosSheet>
</template>
