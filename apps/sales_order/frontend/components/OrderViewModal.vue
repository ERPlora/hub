<script setup lang="ts">
// One order (SALES_ORDER-F09): its number and its state; its customer, days and sales rep and, once invoiced, its
// invoice and how it is paid; its note; its lines (sold by weight, with their kilos) and what it adds up to. A pending
// one is delivered and invoiced from here. Opened from the list it has an address of its own, which «Copy link» copies.
import { formatDateTime, formatMoney, formatQuantity, FormModal, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { pricePer, perUnitPrice, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { about } from '../lib/estimated';
import { statusTone } from '../lib/status';
import type { LineOut, OrderOut } from '../../../../frontend/generated/operation-types/sales_order';
import OrderBreakdown from './OrderBreakdown.vue';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useMayDeliver } from '../composables/useMayDeliver';

const props = withDefaults(defineProps<{ order?: OrderOut | null; orderId?: string }>(), { order: null, orderId: '' });
const open = defineModel<boolean>('open', { default: false });
defineEmits<{ deliver: [order: OrderOut] }>();

// Opened by its id, it follows the order live: what is delivered or cancelled elsewhere shows at once.
const live = props.orderId ? useLive('sales_order.order.get', () => ({ id: props.orderId })) : null;
const shown = computed(() => props.order ?? live?.data.value ?? null);

const { t, locale } = useBaseI18n();
const mayDeliver = useMayDeliver();
const zone = useBusinessZone();
const money = useBusinessMoney();
const price = (cents: number) => formatMoney(cents, locale.value, money.value);
const day = (iso: string) => formatDateTime(iso, locale.value, { only: 'day', timeZone: zone.value });
const longDay = (iso: string) => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

// How its invoice is paid today, as Invoicing says it; nothing for whoever does not see the invoice.
function payment(order: OrderOut): string {
  const due = order.due_date ? longDay(order.due_date) : '';
  switch (order.payment_status) {
    case 'paid':
      return t('sales_order.view.paid');
    case 'cancelled':
      return t('sales_order.view.cancelled');
    case 'overdue':
      return t('sales_order.view.overdueSince', { date: due });
    case 'due':
      return due && t('sales_order.view.dueOn', { date: due });
    default:
      return '';
  }
}

const meta = computed(() => {
  const order = shown.value;
  if (!order) return [];
  const rows: [string, string][] = [
    [t('sales_order.view.customer'), order.customer_name || t('sales_order.deletedCustomer')],
    [t('sales_order.view.date'), day(order.created_at)],
    [t('sales_order.view.delivery'), day(order.delivery_date)],
    [t('sales_order.view.rep'), order.taken_by_name],
  ];
  if (order.invoice_number) rows.push([t('sales_order.view.invoice'), order.invoice_number]);
  const paid = payment(order);
  if (order.invoice_number && paid) rows.push([t('sales_order.view.payment'), paid]);
  if (order.note) rows.push([t('sales_order.view.note'), order.note]);
  return rows;
});

/** What the price of a line not sold by weight is for, when that is not one box: «3,50 € / 100 ud»; nothing for one box. */
function pricedFor(line: LineOut): string {
  const per = { price_quantity: line.price_quantity, pricing_unit: line.unit };
  return pricePer(per, locale.value) ? perUnitPrice(price(line.unit_price), per, locale.value) : '';
}

function weight(line: LineOut): string {
  const kilos = line.kilos ?? String(line.boxes * Number(line.box_weight ?? 1));
  return `${about(`${formatQuantity(kilos, locale.value)} kg`, !line.kilos)} · ${price(line.unit_price)}/kg`;
}

const figures = computed(() => {
  const order = shown.value;
  if (!order) return null;
  const rates = order.rates.map((rate) => ({ rate: rate.rate, surchargeRate: rate.surcharge_rate, base: rate.base, tax: rate.tax, surcharge: rate.surcharge, estimated: rate.estimated }));
  return { rates, base: order.base_amount, tax: order.tax_amount, total: order.total_amount, estimated: order.estimated, toWeigh: order.to_weigh };
});
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="sales-order-view"
    :title="shown?.number ?? ''"
    size="lg"
    :copy-link="!!orderId"
    phone-layout="fullscreen"
    readonly
  >
    <div
      v-if="shown && figures"
      class="order-view"
    >
      <StatusPill
        :label="$t(`sales_order.status.${shown.status}`)"
        :tone="statusTone(shown.status)"
      />
      <InlineFeedback
        v-if="shown.status === 'pending' && shown.tax_changed"
        data-testid="sales-order-view-tax-changed"
        tone="warning"
      >
        {{ $t('sales_order.taxChanged') }}
      </InlineFeedback>
      <dl
        data-testid="sales-order-view-meta"
        class="order-view__meta"
      >
        <div
          v-for="[label, value] in meta"
          :key="label"
        >
          <dt>{{ label }}</dt>
          <dd class="written-lines">
            {{ value }}
          </dd>
        </div>
      </dl>
      <table class="order-view__lines">
        <caption class="order-view__caption">
          {{ $t('sales_order.view.lines') }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {{ $t('sales_order.view.product') }}
            </th>
            <th scope="col">
              {{ $t('sales_order.view.boxes') }}
            </th>
            <th scope="col">
              {{ $t('sales_order.view.amount') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="line in shown.lines"
            :key="line.id"
            data-testid="sales-order-view-line"
          >
            <th scope="row">
              {{ line.name }}
              <span
                v-if="line.weighed"
                class="order-view__weight"
              >{{ weight(line) }}</span>
              <span
                v-else-if="pricedFor(line)"
                class="order-view__weight"
              >{{ pricedFor(line) }}</span>
            </th>
            <td>{{ line.boxes }}</td>
            <td>{{ about(price(line.amount), line.weighed && !line.kilos) }}</td>
          </tr>
        </tbody>
      </table>
      <OrderBreakdown :figures="figures" />
    </div>
    <template
      v-if="shown?.status === 'pending' && mayDeliver"
      #footer
    >
      <ion-button
        data-testid="sales-order-view-deliver"
        @click="$emit('deliver', shown)"
      >
        {{ $t('sales_order.panel.deliver') }}
      </ion-button>
    </template>
  </FormModal>
</template>

<style scoped>
.order-view {
  display: grid;
  gap: 16px;
  justify-items: start;
}

.order-view > * {
  justify-self: stretch;
}

.order-view > :first-child {
  justify-self: start;
}

.order-view__meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 8px 16px;
  margin: 0;
}

.order-view__meta dt {
  font-size: 0.75rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.order-view__meta dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.order-view__lines {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.order-view__caption {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.order-view__lines th,
.order-view__lines td {
  padding: 8px 4px;
  border-block-end: 1px solid var(--ep-border, #d9dde3);
  text-align: start;
  vertical-align: top;
}

.order-view__lines td {
  text-align: end;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.order-view__lines thead th {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ep-text-muted, #5f6b7a);
}

.order-view__lines thead th:not(:first-child) {
  text-align: end;
}

.order-view__weight {
  display: block;
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--ep-text-muted, #5f6b7a);
}
</style>
