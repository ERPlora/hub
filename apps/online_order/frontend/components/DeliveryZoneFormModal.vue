<script setup lang="ts">
// The window of a delivery zone: its name, its postal codes separated by commas, and its minimum order and delivery
// charge in the business's money (empty or 0: no minimum, free). Editing sends only what changed. «Save» waits for the
// business's money, because an amount is read in its currency's decimals.
import { FormModal, type Money, MoneyInput, moneyFieldText, parseMoney } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonInput } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import type { DeliveryZoneIn, DeliveryZoneOut, DeliveryZonePatchIn } from '../operations';

const props = defineProps<{
  /** The zone being edited; `null` for a new one. */
  zone: DeliveryZoneOut | null;
}>();

const open = defineModel<boolean>('open', { default: false });

interface Form {
  name: string;
  codes: string;
  minOrder: string;
  fee: string;
}

const AMOUNTS = ['min_order', 'delivery_fee'] as const;
type Amounts = Record<(typeof AMOUNTS)[number], number>;

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const creation = useCommand('online_order.delivery_zone.create');
const update = useCommand('online_order.delivery_zone.update');
const pending = computed(() => creation.pending.value || update.pending.value);
const error = computed(() => (props.zone ? update.error.value : creation.error.value));
const title = computed(() =>
  props.zone ? t('online_order.zones.form.titleEdit', { name: props.zone.name }) : t('online_order.zones.form.titleNew'),
);
const form = ref<Form>(fromZone(null, undefined));
/** A save was tried: an amount that is not one says so even before leaving its field. */
const tried = ref(false);

function fromZone(zone: DeliveryZoneOut | null, inMoney: Money | undefined): Form {
  if (!zone) return { name: '', codes: '', minOrder: '', fee: '' };
  const amount = (cents: number) => (cents ? moneyFieldText(cents, locale.value, inMoney) : '');
  return { name: zone.name, codes: zone.postal_codes.join(', '), minOrder: amount(zone.min_order), fee: amount(zone.delivery_fee) };
}

/** The form with the amounts still as the zone wrote them in `inMoney` blanked: what the person changed. */
function typed(inMoney: Money | undefined): Form {
  const stored = fromZone(props.zone, inMoney);
  const own = (key: 'minOrder' | 'fee') => (form.value[key] === stored[key] ? '' : form.value[key]);
  return { ...form.value, minOrder: own('minOrder'), fee: own('fee') };
}

watch(
  () => [open.value, props.zone?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    form.value = fromZone(props.zone, money.value);
    tried.value = false;
    creation.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers its money (or changes it) with the window open: an amount the person has not touched is written
// again in its decimals («15.00» is «1500» in yen); one they typed stays as typed.
watch(money, (now, before) => {
  if (!open.value || !props.zone) return;
  const kept = typed(before);
  const written = fromZone(props.zone, now);
  form.value = { ...form.value, minOrder: kept.minOrder || written.minOrder, fee: kept.fee || written.fee };
});

/** The postal codes as typed, one per comma, semicolon or line, once each and in order (as the server keeps them). */
const codes = computed(() => [...new Set(form.value.codes.split(/[,;\n]/).map((code) => code.trim()).filter(Boolean))].sort());

const missing = computed(() => {
  if (!form.value.name.trim()) return t('online_order.zones.form.nameMissing');
  return codes.value.length ? undefined : t('online_order.zones.form.codesMissing');
});

/** Both amounts in minor units, or nothing while one is not an amount (its field says why). */
function amounts(): Amounts | null {
  const [minOrder, fee] = [form.value.minOrder, form.value.fee].map((text) => parseMoney(text, { money: money.value }));
  if (!minOrder.ok || !fee.ok) return null;
  return { min_order: minOrder.cents ?? 0, delivery_fee: fee.cents ?? 0 };
}

function changes(zone: DeliveryZoneOut, now: DeliveryZoneIn & Amounts): DeliveryZonePatchIn {
  const out: DeliveryZonePatchIn = { id: zone.id };
  if (now.name !== zone.name) out.name = now.name;
  if (now.postal_codes.join() !== [...zone.postal_codes].sort().join()) out.postal_codes = now.postal_codes;
  for (const key of AMOUNTS) if (now[key] !== zone[key]) out[key] = now[key];
  return out;
}

async function save(): Promise<void> {
  tried.value = true;
  const read = money.value ? amounts() : null;
  if (!read) return;
  const now = { name: form.value.name.trim(), postal_codes: codes.value, ...read };
  try {
    if (props.zone) await update.run(changes(props.zone, now));
    else await creation.run(now);
  } catch {
    return; // The window says why; what was typed stays.
  }
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('online-order-zone-form', () => typed(money.value), open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="online-order-zone-form"
    :title="title"
    :submit-label="t('online_order.zones.form.save')"
    :pending="pending"
    :error="error"
    :submit-disabled="!money || !!missing"
    :submit-hint="missing"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="online-order-zone-form">
        <BusinessMoneyError />
        <ion-input
          data-testid="online-order-zone-form-name"
          name="name"
          :value="form.name"
          :label="t('online_order.zones.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          :error-text="fieldErrors.name"
          :class="{ 'ion-invalid': !!fieldErrors.name, 'ion-touched': !!fieldErrors.name }"
          @ion-input="form = { ...form, name: String($event.detail.value ?? '') }"
        />
        <ion-input
          data-testid="online-order-zone-form-postal_codes"
          name="postal_codes"
          :value="form.codes"
          :label="t('online_order.zones.form.postalCodes')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :helper-text="t('online_order.zones.form.postalCodesHint')"
          :error-text="fieldErrors.postal_codes"
          :class="{ 'ion-invalid': !!fieldErrors.postal_codes, 'ion-touched': !!fieldErrors.postal_codes }"
          @ion-input="form = { ...form, codes: String($event.detail.value ?? '') }"
        />
        <MoneyInput
          v-model="form.minOrder"
          testid="online-order-zone-form-min_order"
          name="min_order"
          :label="t('online_order.zones.form.minOrder')"
          :money="money"
          :helper-text="t('online_order.zones.form.minOrderHint')"
          :error-text="fieldErrors.min_order"
          :show-error="tried"
        />
        <MoneyInput
          v-model="form.fee"
          testid="online-order-zone-form-delivery_fee"
          name="delivery_fee"
          :label="t('online_order.zones.form.deliveryFee')"
          :money="money"
          :helper-text="t('online_order.zones.form.deliveryFeeHint')"
          :error-text="fieldErrors.delivery_fee"
          :show-error="tried"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.online-order-zone-form {
  display: grid;
  gap: 14px;
}
</style>
