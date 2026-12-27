<script setup lang="ts">
// The check column (WORKBOOK «Vender» — «Cuenta»; the phone's drawer): the bar (park, Tables' button in
// the `table` slot and the customer's in the `customer` slot, «Open checks» and its dropdown, «Close»),
// the heading (title and chips), the lines (they scroll; in the phone's drawer the heading scrolls with them, hub#630)
// and the foot (always in view). It paints what
// the page knows of the check and asks for everything; the page writes (`useTill`). With Kitchen (SALE-F20,
// `kitchen`), the tabs «Check» and «Current order»: the second one shows only what is pending and says how many
// items wait (also to a screen reader); while something waits, both carry the send bar above the foot, so the tab a
// check opens on offers it too (hub#1017); a send goes up (`send`, with its rush). With
// the right to see Kitchen's tickets (`kitchenTickets`), «Orders · N» rides beside the head of what was sent
// (KITCHEN-F19, F20). Android's Back closes the open dropdown.
import { useSystemBack, vNativeAria } from '@erplora/ui/shell';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../../composables/useT';
import { tillTaxName } from '../../lib/breakdown';
import type { PreviewOut } from '../../operations/checkout';
import type { OrderLineOut, OrderOut, OrderRow } from '../../operations/orders';
import type { SettingsOut } from '../../operations/settings';
import CartFooter from './CartFooter.vue';
import CartHeading from './CartHeading.vue';
import CartLines from './CartLines.vue';
import CartToolbar from './CartToolbar.vue';
import KitchenSendBar from './KitchenSendBar.vue';
import KitchenTickets from './KitchenTickets.vue';
import OpenChecksPopover from './OpenChecksPopover.vue';
import PosLoadState from './PosLoadState.vue';
import PreviewFollower from './PreviewFollower.vue';

const props = defineProps<{
  order: OrderOut | null;
  /** The till knows its check but its lines are on their way (opened afresh, another check resumed): it says it loads,
   *  never that the check is empty. */
  reading?: boolean;
  /** The check's title, or the one typed before it exists. */
  label: string;
  /** The preview's total; `undefined` while it is on its way. */
  total: number | undefined;
  /** Why the server could not value the check; `null` when its preview is valid or pending. */
  previewError?: string | null;
  /** The check's valuation (`sale.checkout.preview`): what its ticket discount takes off and its tax; none while it
   *  is on its way. */
  figures?: Pick<PreviewOut, 'ticket_discount_amount' | 'tax_included' | 'tax_total' | 'breakdown'> | null;
  marks: readonly string[];
  staffNames: Readonly<Record<string, string>>;
  settings: SettingsOut;
  customerName: string | null;
  staffId: string | null;
  staffName: string | null;
  needsCustomer: boolean;
  busy: boolean;
  /** The cart is the phone's drawer. */
  drawer: boolean;
  /** Open checks besides this one. */
  openChecks: number;
  /** The number of the check's table (SALE-F19); `null` at none or without Tables. */
  tableNumber?: string | null;
  /** Kitchen on and the right to send to it (SALE-F20): the tabs «Check» and «Current order». */
  kitchen?: boolean;
  /** Kitchen on and the right to see its tickets (KITCHEN-F19): «Orders · N» beside what was sent. */
  kitchenTickets?: boolean;
}>();
const emit = defineEmits<{
  park: [];
  close: [];
  rename: [label: string];
  staff: [];
  askCustomer: [];
  mark: [line: OrderLineOut];
  quantity: [line: OrderLineOut, quantity: string];
  lineDiscount: [line: OrderLineOut];
  note: [line: OrderLineOut];
  gift: [line: OrderLineOut];
  lineStaff: [line: OrderLineOut];
  voidLine: [line: OrderLineOut];
  ticketDiscount: [];
  prebill: [];
  charge: [];
  resume: [row: OrderRow];
  send: [rush: boolean];
}>();

const t = useT();
const checksOpen = shallowRef(false);
useSystemBack(checksOpen, () => (checksOpen.value = false));

const lines = computed(() => props.order?.lines ?? []);
const hasLines = computed(() => lines.value.length > 0);
const total = computed(() => (hasLines.value ? props.total : props.reading ? undefined : 0));
const blockedReason = computed(() => (props.needsCustomer ? t('sale.pos.customerRequiredCharge') : null));

// ── What Charge takes with lines marked (SALE-F22): the server values them, as the checkout sheet will ──
const markedPreview = shallowRef<PreviewOut | undefined>();

/** With prices without VAT, what the total adds to the lines (SALE-F34): the tax all its rows share, by its name, or
 *  «Taxes» for several. With prices with VAT, nothing: the total already says it. */
const taxAdded = computed(() => {
  const figures = props.figures;
  if (!figures || figures.tax_included) return null;
  const labels = new Set(figures.breakdown.map((row) => row.label));
  const [label] = labels;
  const name = labels.size !== 1 ? t('sale.pos.taxes.all') : tillTaxName(label, t);
  return { label: name, amount: figures.tax_total };
});
const markedError = shallowRef<string | null>(null);
/** Another set of marks is another request: the last set's amount never stands for the new one. */
const markedKey = computed(() => props.marks.join(' '));

// ── «Check» and «Current order» (SALE-F20) ──
const tab = shallowRef<'check' | 'round'>('check');
/** Another check on screen starts on «Check»; the first line opening this one keeps the tab chosen. */
watch(
  () => props.order?.id,
  (_id, before) => {
    if (before) tab.value = 'check';
  },
);
/** What the next round sends: the lines not sent yet; a service never goes to the kitchen. */
const pending = computed(() => lines.value.filter((line) => !line.fired_at && !line.is_service));
const roundMode = computed(() => !!props.kitchen && tab.value === 'round');
const shownLines = computed(() => (roundMode.value ? pending.value : lines.value));
const roundLabel = computed(() => {
  const count = pending.value.length;
  if (!count) return t('sale.pos.kitchen.roundTab');
  return t('sale.pos.kitchen.roundTabPending', { count });
});

function onTabChange(event: CustomEvent<{ value?: string | number }>): void {
  const next = String(event.detail.value ?? '');
  if (next === 'check' || next === 'round') tab.value = next;
}

function resume(row: OrderRow): void {
  checksOpen.value = false;
  emit('resume', row);
}

function park(): void {
  checksOpen.value = false;
  emit('park');
}
</script>

<template>
  <aside
    id="pos-cart-drawer"
    class="pos-cart"
    :class="{ 'pos-cart--drawer': drawer }"
    data-testid="pos-cart"
  >
    <CartToolbar
      :parking-enabled="settings.enable_parked_tickets"
      :has-lines="hasLines"
      :open-checks="openChecks"
      :checks-open="checksOpen"
      :drawer="drawer"
      @park="park"
      @toggle-checks="checksOpen = !checksOpen"
      @close="emit('close')"
    >
      <slot name="table" />
      <slot name="customer" />
    </CartToolbar>
    <OpenChecksPopover
      v-if="checksOpen"
      :current-id="order?.id ?? null"
      :parking-enabled="settings.enable_parked_tickets"
      :has-lines="hasLines"
      @resume="resume"
      @park="park"
      @close="checksOpen = false"
    />
    <!-- What sits between the bar and the foot. The side column keeps its heading and scrolls the lines; the phone's
         drawer, and a column too low for a whole line beside them (hub#820), scroll it all as one, so «Charge» stays in
         view above the tab bar (hub#630). The
         send bar rides here too: outside, it took all of this when low, tabs and lines included (hub#787). -->
    <div class="pos-cart__scroll">
      <CartHeading
        :label="label"
        :customer-name="customerName"
        :staff-id="staffId"
        :staff-name="staffName"
        :needs-customer="needsCustomer"
        :table-number="tableNumber ?? null"
        :online="order?.source === 'online'"
        @rename="emit('rename', $event)"
        @staff="emit('staff')"
        @ask-customer="emit('askCustomer')"
      />
      <ion-segment
        v-if="kitchen"
        class="pos-cart__tabs"
        :value="tab"
        data-testid="pos-cart-tabs"
        @ion-change="onTabChange"
      >
        <ion-segment-button
          value="check"
          class="pos-cart__tab"
          :aria-selected="tab === 'check' ? 'true' : 'false'"
          data-testid="pos-cart-tab-check"
        >
          <ion-label>{{ t('sale.pos.kitchen.accountTab') }}</ion-label>
        </ion-segment-button>
        <ion-segment-button
          v-native-aria="{ 'aria-label': roundLabel }"
          value="round"
          class="pos-cart__tab"
          :aria-selected="tab === 'round' ? 'true' : 'false'"
          data-testid="pos-cart-tab-round"
        >
          <ion-label>{{ t('sale.pos.kitchen.roundTab') }}</ion-label>
          <span
            v-if="pending.length"
            class="pos-cart__badge"
            aria-hidden="true"
            data-testid="pos-cart-tab-round-badge"
          >{{ pending.length }}</span>
        </ion-segment-button>
      </ion-segment>
      <div class="pos-cart__body">
        <PosLoadState
          v-if="reading"
          :error="null"
          action=""
          :loading="t('sale.pos.checkLoading')"
          testid="pos-cart-reading"
        />
        <template v-else>
          <p
            v-if="roundMode && pending.length"
            class="pos-cart__hint"
            data-testid="pos-cart-round-hint"
          >
            {{ t('sale.pos.kitchen.roundHint') }}
          </p>
          <div
            v-if="roundMode && !pending.length"
            class="pos-cart__all-sent"
            role="status"
            data-testid="pos-cart-round-empty"
          >
            <strong>{{ t('sale.pos.kitchen.allSent') }}</strong>
            <span>{{ t('sale.pos.kitchen.allSentHint') }}</span>
          </div>
          <CartLines
            v-else
            :lines="shownLines"
            :marks="marks"
            :staff-names="staffNames"
            :allow-discounts="settings.allow_discounts"
            :busy="busy"
            @mark="emit('mark', $event)"
            @quantity="(line, quantity) => emit('quantity', line, quantity)"
            @discount="emit('lineDiscount', $event)"
            @note="emit('note', $event)"
            @gift="emit('gift', $event)"
            @staff="emit('lineStaff', $event)"
            @void="emit('voidLine', $event)"
          >
            <template
              v-if="kitchenTickets && order"
              #sent
            >
              <KitchenTickets :order-id="order.id" />
            </template>
          </CartLines>
        </template>
      </div>
      <KitchenSendBar
        v-if="kitchen && pending.length"
        :pending="pending.length"
        @send="emit('send', $event)"
      />
    </div>
    <PreviewFollower
      v-if="order && marks.length"
      :key="markedKey"
      :order-id="order.id"
      :line-ids="marks"
      @preview="markedPreview = $event"
      @preview-error="markedError = $event"
    />
    <CartFooter
      :has-lines="hasLines"
      :total="total"
      :marked-lines="marks.length"
      :marked-total="markedPreview?.total"
      :preview-error="previewError ?? markedError"
      :discount-percent="order?.discount_percent ?? '0'"
      :discount-amount="order?.discount_amount ?? 0"
      :ticket-discount="figures?.ticket_discount_amount ?? 0"
      :tax-added="taxAdded"
      :allow-discounts="settings.allow_discounts"
      :blocked-reason="blockedReason"
      @discount="emit('ticketDiscount')"
      @prebill="emit('prebill')"
      @charge="emit('charge')"
    />
  </aside>
</template>

<style scoped>
.pos-cart {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--ion-card-background);
  border-left: 1px solid var(--ep-border);
}
/* A scroll container: its automatic minimum height is 0, so it gives way to the bar and the foot. It is also what the
   send bar measures to know whether it can stay pinned (KitchenSendBar, hub#787). */
.pos-cart__scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  overflow-y: auto;
  container: pos-cart-middle / size;
}
/* What is brought into view in it (a line's quantity and the words under it, a field with the cursor) stops above
   «Send order», pinned at its foot while something waits, not under it. Measured: the bar is 67 px. */
.pos-cart__scroll:has(.pos-kitchen-bar) {
  scroll-padding-bottom: 4.25rem;
}
.pos-cart__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
/* The phone's drawer: one scroll for the heading, the tabs and the lines, so the bar and the foot always fit. */
.pos-cart--drawer .pos-cart__body {
  flex: 1 0 auto;
  overflow: visible;
}
/* A side column too low for a whole line beside the heading (95 px), the tabs (60 with their margin) and the send bar
   (67): the same, or the lines get a slit (hub#787, hub#820). Measured: a line is 139 px, so the heading and the tabs
   stay in place only above 360 px; 23rem leaves the line 8 px to spare. The send bar stays pinned down to 13rem
   (KitchenSendBar). */
@container pos-cart-middle (max-height: 23rem) {
  .pos-cart__body {
    flex: 1 0 auto;
    overflow: visible;
  }
}
/* Ionic's segment clips what overflows it, so as a flex item it would give way to the lines down to its padding: 8 px,
   with both tabs cut away under them; and it is as wide as the column, so its margin pushed «Current order» past the
   edge (hub#1435). */
.pos-cart__tabs {
  flex: none;
  width: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.25rem;
  margin: 0 0.75rem 0.5rem;
  padding: 0.25rem;
  background: var(--ep-surface-muted);
  border-radius: 12px;
}
/* A column too low to keep «Send order» pinned (KitchenSendBar): the tabs give up 8 px of spare room around them, so
   that a phone on its side still shows some of the first line as the check opens (hub#800). */
@container pos-cart-middle (max-height: 13rem) {
  .pos-cart__tabs {
    margin-bottom: 0.25rem;
    padding: 0.125rem;
  }
}
.pos-cart__tab {
  min-width: 0;
  min-height: 2.5rem;
  font-weight: 600;
  text-transform: none;
  --background: transparent;
  --background-checked: var(--ion-card-background);
  --color: var(--ion-color-medium-shade);
  --color-checked: var(--ep-primary-text);
  --border-radius: 9px;
  --indicator-color: transparent;
  --indicator-box-shadow: var(--ep-shadow-xs);
  --padding-start: 0.5rem;
  --padding-end: 0.5rem;
}
.pos-cart__badge {
  min-width: 1.35rem;
  padding: 0 0.35rem;
  font-size: 0.75rem;
  line-height: 1.35rem;
  color: var(--ion-color-primary-contrast, #fff);
  background: var(--ion-color-primary, #0091ce);
  border-radius: 999px;
}
.pos-cart__hint {
  margin: 0.25rem 0.75rem 0.5rem;
  font-size: 0.8125rem;
  color: var(--ion-color-medium-shade, #636469);
}
.pos-cart__all-sent {
  display: grid;
  gap: 0.35rem;
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--ion-color-medium-shade, #636469);
}
/* A phone on its side: «All sent» reads over the foot instead of being cut by it (hub#800). */
@media (max-height: 500px) {
  .pos-cart__all-sent {
    padding: 0.5rem 1rem;
  }
}
</style>
