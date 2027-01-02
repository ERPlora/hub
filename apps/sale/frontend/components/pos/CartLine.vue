<script setup lang="ts">
// A line of the check. Left: the circle that marks it for a partial charge (only with two lines or
// more). Middle: «Order N» if the kitchen has it, the name and «Gift»; the price per unit with its unit,
// the gift's reason and the «−N %» of a line discount; the note; the professional (only when the line
// has one; a tap re-assigns it). Right: the server's amount for the line (on a comp, struck through, what it
// would have charged) and either the discount, note and gift buttons with the quantity selector, or — sent
// to the kitchen — the gift, ⊗ «Void this item» and ×quantity: what is comped is usually what was already
// served. A line a voucher pays (SALE-F27) says «Already paid · <voucher>» at 0 and offers only its note
// (until it is sent) and ⊗ to take it off (which gives the session back). Tapping the line itself (never
// its buttons) marks it. Nothing here works money out.
import { QuantityStepper } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import type { OrderLineOut } from '../../../../../frontend/generated/operation-types/sale';
import { useTypedQuantity } from '../../composables/pos/useTypedQuantities';
import { useLocale, useT } from '../../composables/useT';
import { formatMoney, formatPercent, perUnitPrice, quantityWithUnit, useBusinessMoney } from '../../lib/format';
import CartLineDetails from './CartLineDetails.vue';

const props = defineProps<{
  line: OrderLineOut;
  markable: boolean;
  marked: boolean;
  /** The name of the line's professional; `null` while it is not known. */
  staffName: string | null;
  allowDiscounts: boolean;
  /** A write is in flight: the quantity waits. */
  busy?: boolean;
}>();
const emit = defineEmits<{
  mark: [];
  quantity: [quantity: string];
  discount: [];
  note: [];
  gift: [];
  staff: [];
  void: [];
}>();

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();
const typed = useTypedQuantity();

const fired = computed(() => !!props.line.fired_at);
const covered = computed(() => props.line.paid_by_voucher);
const discounted = computed(() => Number(props.line.discount_percent) > 0);
/** Neither in the kitchen nor paid with a voucher: quantity, discount and note can still change. */
const editable = computed(() => !fired.value && !covered.value);

/** «1,50 €», or «12,00 € / kg» (and «/ 100 g») when it is not priced by the unit. */
const price = computed(() =>
  perUnitPrice(formatMoney(props.line.unit_price, locale.value, business.value), props.line, locale.value),
);
/** What the line charges or, struck through on a comp, what it gives away. */
const amount = computed(() => (props.line.is_gift ? props.line.gift_amount : props.line.line_total));
/** A sent line's quantity: «×3», or a measure with its unit («0,5 kg»). */
const quantity = computed(() => {
  const written = quantityWithUnit(props.line.quantity, props.line.unit, locale.value);
  return props.line.unit === 'ud' ? `×${written}` : written;
});
const staffLabel = computed(() => props.staffName ?? t('sale.pos.staffAssigned'));

function onRow(): void {
  if (props.markable) emit('mark');
}
</script>

<template>
  <div
    class="pos-line"
    :class="{ 'pos-line--marked': marked }"
    :data-testid="`pos-line-${line.id}`"
    :data-product-id="line.product_id ?? undefined"
    @click="onRow"
  >
    <ion-button
      v-if="markable"
      fill="clear"
      class="pos-line__mark"
      :data-testid="`pos-line-${line.id}-mark`"
      :aria-pressed="marked ? 'true' : 'false'"
      :aria-label="$t('sale.pos.markLine')"
      :title="$t('sale.pos.markLine')"
      @click.stop="emit('mark')"
    >
      <HubIcon
        v-if="marked"
        name="ion:checkmark-circle"
      />
      <span
        v-else
        class="pos-line__ring"
      />
    </ion-button>
    <div class="pos-line__label">
      <h3>
        <span
          v-if="fired"
          class="pos-line__round"
        >{{ $t('sale.pos.commandRound', { n: line.round_no }) }}</span>
        <span class="pos-line__name">{{ line.name }}</span>
        <span
          v-if="line.is_gift"
          class="pos-line__gift"
        >{{ $t('sale.pos.giftBadge') }}</span>
        <span
          v-if="covered"
          class="pos-line__voucher"
          :data-testid="`pos-line-${line.id}-voucher`"
        >{{ $t('sale.pos.paidWithVoucher', { name: line.voucher_name }) }}</span>
      </h3>
      <p class="pos-line__meta">
        <span class="pos-line__price">{{ price }}</span>
        <span v-if="line.is_gift && line.gift_reason"> · {{ line.gift_reason }}</span>
        <span
          v-if="discounted"
          class="pos-line__discount"
        >−{{ formatPercent(line.discount_percent, locale) }}</span>
      </p>
      <CartLineDetails :line="line" />
      <ion-button
        v-if="line.staff_id"
        fill="clear"
        class="pos-line__staff"
        :data-testid="`pos-line-${line.id}-staff`"
        :title="$t('sale.pos.lineStaffPickerTitle')"
        :aria-label="`${$t('sale.pos.lineStaffPickerTitle')}: ${staffLabel}`"
        :disabled="fired"
        @click.stop="emit('staff')"
      >
        <HubIcon
          slot="start"
          name="ion:person-circle-outline"
        />{{ staffLabel }}
      </ion-button>
    </div>
    <div class="pos-line__end">
      <span
        class="pos-line__amount"
        :class="{ 'pos-line__amount--gift': line.is_gift }"
      >{{ formatMoney(amount, locale, business) }}</span>
      <div class="pos-line__tools">
        <span class="pos-line__actions">
          <ion-button
            v-if="editable && allowDiscounts"
            fill="clear"
            class="pos-line__icon"
            :class="{ 'pos-line__icon--warning': discounted }"
            :data-testid="`pos-line-${line.id}-discount`"
            :title="$t('sale.pos.discountLine')"
            :aria-label="$t('sale.pos.discountLine')"
            @click.stop="emit('discount')"
          >
            <HubIcon :name="discounted ? 'ion:pricetag' : 'ion:pricetag-outline'" />
          </ion-button>
          <ion-button
            v-if="!fired"
            fill="clear"
            class="pos-line__icon"
            :class="{ 'pos-line__icon--primary': !!line.notes }"
            :data-testid="`pos-line-${line.id}-note`"
            :title="$t('sale.pos.lineNote')"
            :aria-label="$t('sale.pos.lineNote')"
            @click.stop="emit('note')"
          >
            <HubIcon name="ion:chatbubbles-outline" />
          </ion-button>
          <ion-button
            v-if="!covered"
            fill="clear"
            class="pos-line__icon"
            :class="{ 'pos-line__icon--success': line.is_gift }"
            :data-testid="`pos-line-${line.id}-gift`"
            :title="$t('sale.pos.giftAction')"
            :aria-label="$t('sale.pos.giftAction')"
            :aria-pressed="line.is_gift ? 'true' : 'false'"
            @click.stop="emit('gift')"
          >
            <HubIcon :name="line.is_gift ? 'ion:gift' : 'ion:gift-outline'" />
          </ion-button>
          <ion-button
            v-if="fired"
            fill="clear"
            class="pos-line__icon pos-line__icon--danger"
            :data-testid="`pos-line-${line.id}-void`"
            :title="$t('sale.pos.voidLine')"
            :aria-label="$t('sale.pos.voidLine')"
            @click.stop="emit('void')"
          >
            <HubIcon name="ion:close-circle-outline" />
          </ion-button>
          <ion-button
            v-else-if="covered"
            fill="clear"
            class="pos-line__icon pos-line__icon--danger"
            :data-testid="`pos-line-${line.id}-remove`"
            :title="$t('sale.pos.removeLine')"
            :aria-label="$t('sale.pos.removeLine')"
            :disabled="busy"
            @click.stop="emit('quantity', '0')"
          >
            <HubIcon name="ion:close-circle-outline" />
          </ion-button>
          <span
            v-if="fired"
            class="pos-line__qty"
          >{{ quantity }}</span>
        </span>
        <QuantityStepper
          v-if="editable"
          :quantity="line.quantity"
          :unit="line.unit"
          decimals
          :disabled="busy"
          :label="t('sale.pos.quantity')"
          :decrease-label="t('sale.pos.decrease')"
          :increase-label="t('sale.pos.increase')"
          testid="pos-qty"
          :error-text="typed.refusalOf(line.id)"
          @unsettled="typed.unsettled(line.id, $event)"
          @change="emit('quantity', $event)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.pos-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin: 0.35rem 0;
  padding: 0.55rem 0.5rem 0.55rem 0.7rem;
  background: var(--ion-card-background, var(--ion-background-color, #fff));
  border: 1px solid var(--ion-border-color, #e6e3db);
  border-radius: 12px;
  cursor: default;
  container-type: inline-size;
}
.pos-line--marked {
  background: color-mix(in srgb, var(--ion-color-primary, #0091ce) 7%, var(--ion-card-background, #fff));
  border-color: var(--ion-color-primary, #0091ce);
}
/* Ionic's iOS button is at least 3.1em high, which beats a `height`: without the minimum the line's buttons stood 55 px
   instead of 44 and the line 163 px, too high for a low check (hub#1435). */
.pos-line__mark,
.pos-line__icon {
  width: 2.75rem;
  height: 2.75rem;
  min-height: 2.75rem;
  margin: 0;
  --padding-start: 0;
  --padding-end: 0;
}
.pos-line__mark {
  flex: none;
  font-size: 1.35rem;
  --color: var(--ion-color-primary);
}
.pos-line__ring {
  width: 1.1rem;
  height: 1.1rem;
  border: 2px solid var(--ion-color-medium, #8b897f);
  border-radius: 50%;
}
.pos-line__label {
  flex: 1;
  min-width: 0;
}
.pos-line__label h3 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  margin: 0;
  font-size: 0.85rem;
  font-weight: 600;
}
.pos-line__round,
.pos-line__gift,
.pos-line__voucher {
  padding: 0.05rem 0.4rem;
  font-size: 0.68rem;
  font-weight: 700;
  border-radius: 6px;
}
.pos-line__round,
.pos-line__voucher {
  color: var(--ion-color-success-shade, #1e8e3e);
  background: color-mix(in srgb, var(--ion-color-success, #2dd36f) 15%, transparent);
}
.pos-line__round {
  border-radius: 999px;
}
.pos-line__gift {
  color: var(--ion-color-success-contrast, #000);
  background: var(--ion-color-success, #2dd55b);
}
.pos-line__meta {
  margin: 0.15rem 0 0;
  font-size: 0.7rem;
  color: var(--ion-color-medium, #8b897f);
}
.pos-line__discount {
  margin-left: 0.3rem;
  padding: 0.02rem 0.35rem;
  font-weight: 700;
  color: var(--ion-color-warning-contrast, #000);
  background: var(--ion-color-warning, #ffc409);
  border-radius: 6px;
}
.pos-line__staff {
  min-height: 2.5rem;
  margin: 0.2rem 0 0;
  font-size: 0.85rem;
  --color: var(--ion-color-medium);
  --padding-start: 0;
  --padding-end: 0.4rem;
}
.pos-line__staff:disabled {
  cursor: default;
}
.pos-line__end,
.pos-line__tools {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.3rem;
}
.pos-line__amount {
  font-size: 0.84rem;
  font-weight: 700;
  white-space: nowrap;
}
.pos-line__amount--gift {
  text-decoration: line-through;
  opacity: 0.55;
}
.pos-line__actions {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
}
.pos-line__icon {
  font-size: 1.1rem;
  --color: var(--ion-color-medium);
  --border-radius: 8px;
}
.pos-line__icon:hover {
  --background: var(--ep-surface-muted);
}
.pos-line__icon--warning { --color: var(--ep-warning-text); }
.pos-line__icon--primary { --color: var(--ion-color-primary); }
.pos-line__icon--success { --color: var(--ion-color-success); }
.pos-line__icon--danger { --color: var(--ion-color-danger); }
.pos-line__qty {
  font-weight: 700;
  color: var(--ion-color-medium, #8b897f);
}
@media (max-width: 820px) {
  .pos-line {
    align-items: flex-start;
  }
}
/* The words keep 7rem beside the mark, the icons and the gaps, as a tablet's check leaves them; on a phone they kept 3rem
   (interface at 120 %, hub#5013): there the amount stays by the words and the buttons wrap onto rows of their own. */
@container (max-width: 19.2rem) {
  .pos-line__end { display: contents; }
  .pos-line__tools {
    flex: 1 0 100%;
    flex-flow: row wrap;
    justify-content: flex-end;
  }
}
</style>
