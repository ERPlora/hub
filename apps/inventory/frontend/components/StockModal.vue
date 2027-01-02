<script setup lang="ts">
// The stock dialogs of a product (WORKBOOK «Recepción», «Recuento», «Baja», INVENTORY-F13/F14/F15),
// the old receive and count modals plus the write-off (waste, breakage, own consumption):
//   - receive: «Current stock», «Quantity received», «Unit cost (<currency>)» → `inventory.stock.receive`;
//   - count: «Current stock», «Difference» once there is a figure, «Counted stock» (the total, not
//     the difference), «Reason (required)» → `inventory.stock.count`;
//   - write_off: the quantity and its reason → `inventory.stock.write_off`.
// The action marks the quantity or the reason still missing; quantities go in the
// product's unit (its step stated); a refusal stays in the dialog under its field until that field is corrected. A
// receipt reads its unit cost in the business's money: «Record receipt» waits in grey until the business answers it,
// and says so with «Retry» if that read fails (hub#946); a count or a write-off reads no amount and never waits.
// A receipt or a write-off whose answer is lost on its way says that it could not be confirmed, and pressing again is
// the same attempt, which the server does not do twice.
import { FormModal, missingOf, MoneyInput, parseMoney } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonInput, IonItem, IonLabel, IonList, IonNote } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../composables/useT';
import type { Unit } from '../composables/useUnits';
import { formatQuantity, formatSignedQuantity, useBusinessMoney } from '../lib/format';
import { quantityDifference, readQuantity } from '../lib/quantity';
import QuantityInput from './QuantityInput.vue';
import type { ProductDetailOut, ProductListRow, ProductOut } from '../../../../frontend/generated/operation-types/inventory';

type Product = ProductOut & Partial<Pick<ProductListRow, 'field_values'> & Pick<ProductDetailOut, 'custom_fields'>>;
export type StockAction = 'receive' | 'count' | 'write_off';

const props = defineProps<{ kind: StockAction; product: Product | null; units: readonly Unit[] }>();
const open = defineModel<boolean>('open', { default: false });

const { t, locale } = useT();
const business = useBusinessMoney();
const receive = useAttemptedWrite('inventory.stock.receive', 'stock-reception', () => t('inventory.stock.receiveUnknown'));
const count = useCommand('inventory.stock.count');
const writeOff = useAttemptedWrite('inventory.stock.write_off', 'stock-write-off', () => t('inventory.stock.writeOffUnknown'));
const command = computed(() => ({ receive, count, write_off: writeOff })[props.kind]);

const qty = ref('');
const cost = ref('');
const reason = ref('');
const tried = ref(false);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    qty.value = '';
    cost.value = '';
    reason.value = '';
    tried.value = false;
    receive.start();
    writeOff.start();
    count.error.value = null;
  },
  { immediate: true },
);

const TEXTS = {
  receive: { title: 'inventory.stock.receiveTitle', qty: 'inventory.stock.receiveQty', submit: 'inventory.stock.receiveSubmit' },
  count: { title: 'inventory.stock.countTitle', qty: 'inventory.stock.countQty', submit: 'inventory.stock.countSubmit' },
  write_off: { title: 'inventory.stock.writeOffTitle', qty: 'inventory.stock.writeOffQty', submit: 'inventory.stock.writeOffSubmit' },
} as const;
const texts = computed(() => TEXTS[props.kind]);

const error = computed(() => command.value.error.value);
const pending = computed(() => command.value.pending.value);
/** The key the quantity is refused by in each command: FormModal hears a field corrected by its name. */
const QTY_KEY = { receive: 'items.0.qty', count: 'stock', write_off: 'qty' } as const;
const qtyKey = computed(() => QTY_KEY[props.kind]);
const step = computed(() => props.units.find((unit) => unit.code === props.product?.unit)?.increment);
const read = computed(() => readQuantity(qty.value, locale.value));
const needsReason = computed(() => props.kind !== 'receive');

/** The count's difference, once the counted stock reads as a figure. */
const difference = computed(() => {
  if (props.kind !== 'count' || !props.product || !read.value.ok || read.value.value === null) return null;
  return quantityDifference(read.value.value, props.product.stock);
});

const missing = computed(() => missingOf({ [qtyKey.value]: qty.value, reason: !needsReason.value || reason.value }));
/** A receipt's unit cost is read in the business's money: until it answers, «Record receipt» waits (hub#946). */
const waitsForMoney = computed(() => props.kind === 'receive' && !business.value);

async function save(): Promise<void> {
  // No unit cost is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#946). Nor judged: the attempt counts only once the money is known, or the
  // field would call «¥1500» not an amount while the dialog waits.
  if (waitsForMoney.value) return;
  tried.value = true;
  const product = props.product;
  const quantity = read.value;
  const unitCost = parseMoney(cost.value, { money: business.value });
  if (!product || !quantity.ok || quantity.value === null || !unitCost.ok) return;
  try {
    if (props.kind === 'receive') {
      await receive.run({ items: [{ product_id: product.id, qty: quantity.value, unit_cost: unitCost.cents }] });
    } else if (props.kind === 'count') {
      await count.run({ product_id: product.id, stock: quantity.value, reason: reason.value.trim() });
    } else {
      await writeOff.run({ product_id: product.id, qty: quantity.value, reason: reason.value.trim() });
    }
  } catch {
    return; // the dialog paints the error and stays open.
  }
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('inventory-stock-form', () => ({ qty: qty.value, cost: cost.value, reason: reason.value }), open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    :title="$t(texts.title, { name: product?.name ?? '' })"
    testid="inventory-stock-form"
    :submit-label="$t(texts.submit)"
    :pending="pending"
    :error="error"
    :missing="missing"
    :submit-disabled="waitsForMoney"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="stock-form">
        <BusinessMoneyError v-if="kind === 'receive'" />
        <ion-list lines="full">
          <ion-item data-testid="inventory-stock-current">
            <ion-label>{{ $t('inventory.stock.current') }}</ion-label>
            <ion-note slot="end">
              {{ formatQuantity(product?.stock ?? '0', locale) }}
            </ion-note>
          </ion-item>
          <ion-item
            v-if="difference !== null"
            data-testid="inventory-stock-diff"
          >
            <ion-label>{{ $t('inventory.stock.countDiff') }}</ion-label>
            <ion-note
              slot="end"
              :color="difference.startsWith('-') ? 'danger' : 'success'"
            >
              {{ formatSignedQuantity(difference, locale) }}
            </ion-note>
          </ion-item>
        </ion-list>
        <QuantityInput
          v-model="qty"
          testid="inventory-stock-qty"
          :label="$t(texts.qty)"
          :unit="product?.unit"
          :step="step"
          :name="qtyKey"
          :error-text="fieldErrors[qtyKey]"
          :show-error="tried"
        />
        <MoneyInput
          v-if="kind === 'receive'"
          v-model="cost"
          testid="inventory-stock-cost"
          :money="business"
          :label="business ? $t('inventory.stock.receiveCostIn', { currency: business.currency }) : $t('inventory.stock.receiveCost')"
          name="items.0.unit_cost"
          :error-text="fieldErrors['items.0.unit_cost']"
          :show-error="tried"
        />
        <ion-input
          v-if="needsReason"
          data-testid="inventory-stock-reason"
          :model-value="reason"
          :label="$t('inventory.stock.reason')"
          :helper-text="kind === 'write_off' ? $t('inventory.stock.writeOffReasons') : undefined"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="500"
          name="reason"
          :error-text="fieldErrors.reason"
          :class="{ 'ion-invalid': !!fieldErrors.reason, 'ion-touched': !!fieldErrors.reason }"
          @update:model-value="reason = $event === null || $event === undefined ? '' : String($event)"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.stock-form {
  display: grid;
  gap: 16px;
}
</style>
