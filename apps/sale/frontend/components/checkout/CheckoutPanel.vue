<script setup lang="ts">
// What the charge sheet holds (WORKBOOK «Pantallas · Cobro», the old `.pay-sheet`): the head, the
// amount to charge, big (the server's: `sale.checkout.preview`, never the screen's arithmetic), «Paying
// N lines of <total>» for part of a check and «Remaining» while splitting; what the sale is (CheckoutSide),
// with Services on «Lines paid another way» (VoucherLines, SALE-F27: a line paid with a voucher goes to 0
// in the preview), and how it is paid (CheckoutTender); the foot with «Charge». Mounted once per opening of the sheet:
// the attempt key is born here (useCheckout) and nothing is read while the sheet is closed.
// What decides is the server's: the total, the cash limit and the ticket limit (preview), the methods
// that may charge (`allowed`), the default document (`sale.pos_settings.get`); the client only adds up
// what the person types, and the server re-checks it all when charging.
import { InlineFeedback, useRefusal } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon, toastWarning, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';

import type { CustomerSnapshot } from '../../../../customer/frontend/components/CustomerSearch.vue';
import { useChargedVersion } from '../../composables/checkout/useChargedVersion';
import { useCheckout } from '../../composables/checkout/useCheckout';
import { useTender } from '../../composables/checkout/useTender';
import { useMoneyText } from '../../composables/useMoneyText';
import { useLocale, useT } from '../../composables/useT';
import { type ChargeBlock, chargeBlock, shortOfAdded } from '../../lib/checkout/blocks';
import { chargeableMethods } from '../../lib/checkout/methods';
import { recipientComplete, recipientFrom, recipientPayload } from '../../lib/checkout/recipient';
import { type Added, addedAcross, NOTHING_ADDED, stepBlock } from '../../lib/checkout/steps';
import { recipientIssue } from '../../lib/checkout/taxId';
import { useBusinessMoney } from '../../lib/format';
import type { PreviewIn } from '../../operations/checkout';
import type { DocumentType } from '../../operations/fields';
import type { SaleOut } from '../../operations/sales';
import type { PaymentMethodOut } from '../../operations/settings';
import CashSessionWindow from './CashSessionWindow.vue';
import CheckoutFoot from './CheckoutFoot.vue';
import CheckoutSide from './CheckoutSide.vue';
import CheckoutSteps from './CheckoutSteps.vue';
import CheckoutTender from './CheckoutTender.vue';
import VoucherLines from './VoucherLines.vue';

const props = defineProps<{
  orderId: string;
  /** The lines marked to pay on their own; empty = the whole check. */
  lineIds: readonly string[];
  orderVersion: number;
  customer: CustomerSnapshot | null;
  staffId: string | null;
}>();

const emit = defineEmits<{
  /** The sale, and the lines it charged (none = the whole check). */
  charged: [sale: SaleOut, lineIds: readonly string[]];
  /** The steps have recorded their part of the sale, or were closed without it: nothing is left to do here. */
  done: [sale: SaleOut];
  /** Its ✕: closing it would throw away the payments it holds, if any. */
  close: [];
  /** Off to another screen: the sheet closes at once. */
  leave: [];
  busy: [busy: boolean];
  /** Payments taken in a split and not yet charged: closing the sheet now would lose them. */
  holding: [holding: boolean];
}>();

// Frozen on purpose: this opening charges what it showed, whatever the till's live check does next (its version, too:
// useChargedVersion). Only a line split here to pay with a voucher adds its new lines to a part charge.
const lineIds = shallowRef<readonly string[]>([...props.lineIds]);
const openedVersion = props.orderVersion;

/** Methods are a handful; one page holds them all. */
const METHODS_PAGE = 100;
const SALES_PATH = '/sale/sales';
/** Where a cash session is opened when its window cannot load here (CASH_REGISTER-F03). */
const DRAWER_PATH = '/cash_register/sessions';

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();
const router = useRouter();
const session = useSession();
const money = useMoneyText();

// ── What the server says ──────────────────────────────────────────────────────────────────────
const partial = computed(() => lineIds.value.length > 0);
const previewParams = computed<PreviewIn>(() =>
  partial.value ? { order_id: props.orderId, line_ids: [...lineIds.value] } : { order_id: props.orderId },
);
const preview = useLive('sale.checkout.preview', previewParams);
/** The whole check, for «Paying N lines of <total>» (the same subscription as above when nothing is marked). */
const whole = useLive('sale.checkout.preview', () => ({ order_id: props.orderId }));
const methodPage = useLive('sale.payment_method.list', { limit: METHODS_PAGE });
const settings = useLive('sale.pos_settings.get', {});

/** The read behind `business` (the SDK shares the subscription): the total waits for it, so its failure is said too. */
const businessRead = useLive('base.business.get', {});
/** The steps of other apps, read with the rest so they are known when the tenders come (CheckoutSteps shares it). */
useLive('sale.checkout.steps', {});

const reads = [preview, whole, methodPage, settings, businessRead];
const readError = computed(() => reads.map((read) => read.error.value).find(Boolean) ?? null);
const reconnecting = computed(() => reads.some((read) => read.status.value === 'reconnecting'));

/** From the tap on «Retry» until the server answers again (a result or another error): loading again. */
const retrying = shallowRef(false);
watch([readError, preview.data], () => (retrying.value = false));
function retry(): void {
  retrying.value = true;
  preview.refresh();
}
/** A read failed: its error replaces what was loading, never both (and «Retry» brings the loading back). Not while this
 *  attempt's charge is in flight, unknown or done: the check it closed cannot be read, and «nothing was charged» would lie. */
const failed = computed(() => !!readError.value && !retrying.value && !chargeOpen.value);

/** The amount to charge; `undefined` until the server has worked it out and the business has said its money (hub#921:
 *  nothing is typed or charged before it, nor the total painted with two decimals that the yen does not have). */
const total = computed(() => (preview.status.value === 'loading' || !business.value ? undefined : preview.data.value?.total));
const cashLimit = computed(() => preview.data.value?.cash_limit ?? null);
/** What the cash limit looks at: the whole operation, also when this is one part of a check. */
const operationTotal = computed(() => (total.value === undefined ? undefined : (preview.data.value?.operation_total ?? total.value)));
const ticketLimit = computed(() => preview.data.value?.ticket_limit ?? null);
/** Only a page of methods says whether there is any: an error or a dropped stream is not «none». */
const methodsLoaded = computed(() => methodPage.data.value !== undefined);
const methods = computed<PaymentMethodOut[]>(() => chargeableMethods(methodPage.data.value?.rows ?? []));

const partialText = computed(() => {
  const wholeTotal = whole.data.value?.total;
  if (!partial.value || wholeTotal === undefined || whole.status.value === 'loading') return '';
  return t('sale.checkout.payingPart', { n: lineIds.value.length, total: money(wholeTotal) });
});

// ── What the person chooses and types, and what the steps of other apps add (SALE-F39) ─────────
/** What the steps add to the payment being typed; each leg of a split takes it with it. */
const added = shallowRef<Added>(NOTHING_ADDED);
const tender = useTender({ total, methods, cashLimit, operationTotal, money: business, added });
/** What is charged: the sale and what the steps add to its payments. */
const due = computed(() => (total.value === undefined ? undefined : tender.due.value));
const discount = computed(() => preview.data.value?.discount_amount ?? 0);
const wordsOf = (what: Added): string =>
  what.amount > 0 ? t('sale.checkout.added', { amount: money(what.amount), label: what.label.toLocaleLowerCase(locale.value) }) : '';
const addedText = computed(() => wordsOf(tender.splitting.value ? addedAcross(tender.legs.value.map((leg) => leg.added)) : added.value));

const recipient = ref(recipientFrom(props.customer));
const complete = computed(() => recipientComplete(recipient.value));
const chosenDocument = shallowRef<DocumentType | null>(null);
const overLimit = computed(() => ticketLimit.value !== null && total.value !== undefined && total.value > ticketLimit.value);
const defaultDocument = computed<DocumentType>(() => {
  const current = settings.data.value;
  if (current?.default_document_type === 'invoice') return 'invoice';
  return current?.auto_invoice_with_tax_id && props.customer?.customer_tax_id.trim() ? 'invoice' : 'ticket';
});
/** Above the ticket limit the law decides: an invoice. */
const documentType = computed<DocumentType>({
  get: () => (overLimit.value ? 'invoice' : (chosenDocument.value ?? defaultDocument.value)),
  set: (next) => (chosenDocument.value = next),
});
/** The side group unfolded on a phone; what has to be answered opens it. */
const sideOpen = shallowRef(false);
const needsRecipient = computed(() => documentType.value === 'invoice' && !complete.value);
watch(needsRecipient, (needed) => needed && (sideOpen.value = true), { immediate: true });

const block = computed<ChargeBlock | null>(() =>
  due.value === undefined
    ? null
    : (shortOfAdded(
        chargeBlock({
          requireCustomer: !!settings.data.value?.require_customer,
          hasCustomer: !!props.customer,
          documentType: documentType.value,
          recipientComplete: complete.value,
          recipientIssue: recipientIssue(recipient.value),
          total: tender.splitting.value ? (total.value ?? 0) : due.value,
          operationTotal: operationTotal.value,
          cashLimit: cashLimit.value,
          method: tender.method.value,
          typed: tender.typed.value,
          splitting: tender.splitting.value,
          legs: tender.legs.value,
        }),
        tender.short.value,
        wordsOf(added.value),
      ) ?? (tender.taking.value ? stepBlock(added.value) : null)),
);
const ready = computed(
  () => total.value !== undefined && !readError.value && methodsLoaded.value && (methods.value.length > 0 || total.value === 0),
);

// ── Charging ──────────────────────────────────────────────────────────────────────────────────
const steps = useTemplateRef<InstanceType<typeof CheckoutSteps>>('steps');
/** The sale is charged: the till has it already, and the steps record their part of it. */
const charged = shallowRef<SaleOut | null>(null);
const finished = shallowRef(false);
const checkout = useCheckout({ onCharged: afterCharge });
const changed = () => (checkout.failure.value?.kind === 'refused' && checkout.failure.value.code === 'sale.order_changed' ? checkout.failure.value : null);
const charging = useChargedVersion(() => preview.data.value?.order_version, changed, openedVersion);
/** The last refusal as a form says it: one about how the sale is paid goes once the way to pay changes (SALE-F08). */
const said = useRefusal(() => (checkout.failure.value?.kind === 'refused' ? checkout.failure.value : null), { inView: useTemplateRef('panel') });
watch([tender.method, tender.legs], () => said.changed('payments'));
const failure = computed(() => (checkout.failure.value?.kind === 'refused' && !said.showsError.value ? null : checkout.failure.value));
const busy = computed(() => checkout.busy.value || (charged.value !== null && !finished.value));
const chargeOpen = computed(() => busy.value || finished.value || checkout.failure.value?.kind === 'unknown');
/** What the steps are mounted with, once the methods are there, for a sale that charges something: the payment being
 *  taken (none once a split is covered: they stay, hidden, to record theirs) and its share of the discounts. */
const stepProps = computed(() => {
  const method = tender.method.value;
  if (!methodsLoaded.value || !method || !total.value) return null;
  const { amount, tendered } = tender.taking.value ?? { amount: 0, tendered: 0 };
  const payment = tender.splitting.value ? tender.legs.value.length + 1 : 1;
  return { total: amount, discount: Math.round((discount.value * amount) / total.value), method, tendered, payment, staffId: props.staffId };
});
/** The tenders wait the first time for the steps over them: a row that came after the keypad would push it down. */
const stepsReady = shallowRef(false);
const tendersWait = computed(() => !!stepProps.value && !stepsReady.value);

function afterCharge(sale: SaleOut): void {
  emit('charged', sale, lineIds.value);
  if (!steps.value) return finish(sale);
  charged.value = sale;
  steps.value.afterCharge(sale, checkout.key.value, tender.splitting.value ? tender.legs.value.map((leg) => leg.added ?? NOTHING_ADDED) : [added.value]);
}

function finish(sale: SaleOut): void {
  finished.value = true;
  emit('done', sale);
}

// ── Lines paid with a voucher (SALE-F27) ──────────────────────────────────────────────────────
/** Services is on in this business and the person may spend its sessions. */
const vouchers = computed(
  () => !!session.me.value?.apps.some((app) => app.label === 'service' && app.state === 'on') && session.can('service.redeem_package'),
);
const previewLines = computed(() => preview.data.value?.lines ?? []);

function onSplit(newLines: readonly string[]): void {
  if (partial.value) lineIds.value = [...lineIds.value, ...newLines];
}
watch(busy, (now) => emit('busy', now));
const holding = computed(() => tender.legs.value.length > 0 && !chargeOpen.value);
watch(holding, (now) => emit('holding', now));

function pick(method: PaymentMethodOut): void {
  if (!tender.pick(method)) toastWarning(t('sale.checkout.cashLimitReason', { amount: money(cashLimit.value) }));
}

/** The blocks the recipient's box itself explains: the side opens on them. */
const RECIPIENT_BLOCKS = new Set(['recipient', 'taxIdInvalid', 'idTypeRequired']);

function onBlocked(reason: ChargeBlock, message: string): void {
  toastWarning(message);
  if (RECIPIENT_BLOCKS.has(reason.kind)) sideOpen.value = true;
}

/** What the server refused on a field of the recipient (SALE-F04), said under that field until the recipient is edited. */
watch(
  () => JSON.stringify(recipient.value),
  () => ['customer_tax_id', 'customer_id_type'].forEach((field) => said.changed(field)),
);
const recipientErrors = computed(() => {
  const { customer_tax_id: taxId, customer_id_type: idType } = said.fieldErrors.value;
  return taxId || idType ? { taxId, idType } : undefined;
});
watch(recipientErrors, (errors) => errors && (sideOpen.value = true));

function confirm(): void {
  const payments = tender.payments();
  if (!payments) return;
  void checkout.charge({
    order_id: props.orderId,
    ...(partial.value ? { line_ids: [...lineIds.value] } : {}),
    order_version: charging.version.value,
    payments,
    document_type: documentType.value,
    ...(props.customer ? { customer_id: props.customer.customer_id } : {}),
    ...recipientPayload(recipient.value),
    staff_id: props.staffId,
  });
}

function checkSales(): void {
  void router.push(SALES_PATH);
  emit('leave');
}

/** Cash register is on in this business and this person may open its session. */
const canOpenDrawer = computed(
  () => !!session.me.value?.apps.some((app) => app.label === 'cash_register' && app.state === 'on') && session.can('cash_register.add_session'),
);

/** Cash refused with the drawer closed (SALE-F08): Cash register's window opens the session over this sheet. */
const drawerOpen = shallowRef(false);

/** That window could not load: to Cash register to open it there; the check stays on the till. */
function goToDrawer(): void {
  void router.push(DRAWER_PATH);
  emit('leave');
}
</script>

<template>
  <div
    ref="panel"
    class="sale-checkout"
    data-testid="sale-checkout"
  >
    <div class="sheet-h">
      <h2
        class="sheet-h__title"
        data-testid="sale-checkout-title"
      >
        {{ $t('sale.checkout.title') }}
      </h2>
      <ion-button
        fill="clear"
        color="medium"
        class="sheet-h__close"
        data-testid="sale-checkout-close"
        :aria-label="$t('sale.checkout.close')"
        :title="$t('sale.checkout.close')"
        :disabled="busy"
        @click="emit('close')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:close"
        />
      </ion-button>
    </div>
    <div class="sheet-top">
      <InlineFeedback
        v-if="failed && readError"
        class="pay-error"
        tone="danger"
        data-testid="sale-checkout-read-error"
      >
        {{ readError.message }}
        <template #actions>
          <ion-button
            fill="clear"
            size="small"
            data-testid="sale-checkout-retry"
            @click="retry"
          >
            {{ $t('sale.live.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <p
        v-else-if="reconnecting"
        class="pay-note"
        role="status"
      >
        {{ $t('sale.live.reconnecting') }}
      </p>
      <div
        v-if="total !== undefined || !failed"
        class="pay-total"
        data-testid="sale-checkout-total"
        aria-live="polite"
      >
        <template v-if="total !== undefined">
          {{ money(total) }}
        </template>
        <span
          v-else
          class="pay-total__loading"
        >
          <ion-spinner
            name="crescent"
            aria-hidden="true"
          />
          {{ $t('sale.checkout.loadingTotal') }}
        </span>
      </div>
      <div
        v-if="addedText"
        class="pay-part"
        data-testid="sale-checkout-added"
      >
        {{ addedText }}
      </div>
      <div
        v-if="partialText"
        class="pay-part"
        data-testid="sale-checkout-partial"
      >
        {{ partialText }}
      </div>
      <div
        v-if="tender.splitting.value"
        class="pay-remaining"
        data-testid="sale-checkout-remaining"
        aria-live="polite"
        :data-covered="tender.remaining.value === 0 ? 'true' : undefined"
      >
        <span>{{ $t('sale.checkout.remaining') }}</span>
        <span class="pay-remaining__value">{{ money(tender.remaining.value) }}</span>
      </div>
    </div>
    <div class="pay">
      <CheckoutSide
        v-model:document="documentType"
        v-model:recipient="recipient"
        v-model:open="sideOpen"
        class="pay-side"
        :over-limit="overLimit"
        :ticket-limit="ticketLimit"
        :recipient-errors="recipientErrors"
      >
        <VoucherLines
          v-if="vouchers"
          :order-id="orderId"
          :lines="previewLines"
          :customer-id="customer?.customer_id ?? null"
          @split="onSplit"
          @wrote="charging.wrote"
        />
      </CheckoutSide>
      <div class="pay-tender">
        <CheckoutSteps
          v-if="stepProps"
          ref="steps"
          v-bind="stepProps"
          :idle="!tender.taking.value"
          :locked="busy"
          @update:added="added = $event"
          @ready="stepsReady = true"
          @done="charged && finish(charged)"
        />
        <p
          v-if="(!methodsLoaded || tendersWait) && !failed"
          class="pay-note"
          data-testid="sale-checkout-methods-loading"
        >
          <ion-spinner
            name="crescent"
            aria-hidden="true"
          />
          {{ $t('sale.checkout.loadingMethods') }}
        </p>
        <p
          v-else-if="methodsLoaded && !methods.length"
          class="pay-note"
          data-testid="sale-checkout-no-methods"
        >
          {{ $t('sale.checkout.noMethods') }}
        </p>
        <CheckoutTender
          v-else-if="methodsLoaded && due !== undefined && !charged"
          :methods="methods"
          :method="tender.method.value"
          :cash-off="tender.cashOff.value"
          :splitting="tender.splitting.value"
          :legs="tender.legs.value"
          :typed="tender.typed.value"
          :change="tender.change.value"
          :total="due"
          :remaining="tender.remaining.value"
          :added="added.amount"
          :block="block"
          @pick="pick"
          @key="tender.press"
          @split="tender.startSplit"
          @add="tender.addLeg"
          @edit="tender.editLeg"
          @remove="tender.removeLeg"
        />
      </div>
    </div>
    <CheckoutFoot
      v-if="!charged"
      class="sheet-foot"
      :total="due"
      :method="tender.method.value"
      :split="tender.splitting.value || tender.legs.value.length > 0"
      :block="block"
      :busy="checkout.busy.value"
      :ready="ready"
      :failure="failure"
      :can-open-drawer="canOpenDrawer"
      @confirm="confirm"
      @blocked="onBlocked"
      @check-sales="checkSales"
      @open-drawer="drawerOpen = true"
    />
    <CashSessionWindow
      v-if="canOpenDrawer"
      v-model:open="drawerOpen"
      @opened="checkout.clearFailure"
      @unavailable="goToDrawer"
    />
  </div>
</template>

<style scoped>
/* One column on a phone: head, figure, then what scrolls (the side group folded above the tender), and
   the foot stuck to the bottom so «Charge» never needs a scroll. */
.sale-checkout {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  background: var(--ion-background-color, #fff);
  color: var(--ion-text-color, #1c1b18);
}

.sheet-h,
.sheet-top {
  flex: none;
  padding: 0 1rem;
}

.sheet-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.4rem;
  padding-top: 0.6rem;
}

.sheet-h__title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
}

.sheet-h__close {
  margin: 0;
  font-size: 1.1rem;
}

.pay-total {
  margin: 0.2rem 0 1rem;
  font-size: 2.4rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  text-align: center;
}

/* The error stands where the figure would: the same room below it. */
.pay-error {
  margin: 0 0 0.9rem;
}

.pay-total__loading {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--ion-color-medium, #8b897f);
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0;
}

.pay-part {
  margin: -0.6rem 0 0.9rem;
  color: var(--ion-color-medium, #8b897f);
  font-size: 0.9rem;
  text-align: center;
}

/* The remaining, out of the scroll: the figure looked at on every leg; accent while something is left,
   success once covered. */
.pay-remaining {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin: -0.6rem 0 0.9rem;
  padding: 0.5rem 0.7rem;
  border: 1px solid var(--ion-border-color, #e6e3db);
  border-radius: 0.7rem;
  background: var(--ion-card-background, var(--ion-background-color, #fff));
  color: var(--ion-color-medium, #8b897f);
  font-size: 0.9rem;
  font-weight: 600;
}

.pay-remaining__value {
  color: var(--ion-color-primary, #0091ce);
  font-size: 1.35rem;
  font-weight: 800;
}

.pay-remaining[data-covered] {
  border-color: var(--ion-color-success, #2dd36f);
  background: color-mix(in srgb, var(--ion-color-success, #2dd36f) 10%, transparent);
}

.pay-remaining[data-covered] .pay-remaining__value {
  color: var(--ion-color-success, #2dd36f);
}

.pay-note {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.6rem;
  color: var(--ion-color-medium, #8b897f);
  font-size: 0.9rem;
}

/* Never shrinks: shrunk to the sheet's height, its keypad would spill behind the foot, out of any scroll's reach (hub#456). */
.pay {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: 0.8rem;
  min-height: 8rem;
  padding: 0 1rem 0.75rem;
}

.sheet-foot {
  position: sticky;
  bottom: 0;
  flex: none;
  padding: 0.75rem 1rem calc(1rem + var(--ion-safe-area-bottom, 0px));
  border-top: 1px solid var(--ion-border-color, #e6e3db);
  background: var(--ion-background-color, #fff);
}

/* A low phone (375x667, 360x640, 320x568): a tighter sheet, so the whole cash keypad stands above the foot as it opens,
   also under a «Tip» row; the keys keep their size (hub#630) and the buttons above them come down to the touch minimum
   (hub#4516). The figure goes up beside the title, between it and «Close» (the foot's «Charge» says it too), only when
   nothing stands above it: a note or an error keeps the figure on its own row. */
@media (max-width: 820px) and (max-height: 700px) {
  .sheet-h {
    margin-bottom: 0;
    padding-top: 0.4rem;
  }

  .pay-total {
    margin: 0 0 0.5rem;
    font-size: 2rem;
  }

  .pay :deep(.pay-methods) {
    margin-bottom: 0;
  }

  .sheet-foot {
    padding: 0.5rem 1rem calc(0.5rem + var(--ion-safe-area-bottom, 0px));
  }

  .pay-total:first-child {
    display: flex;
    justify-content: flex-end;
    margin: -2.5rem 2.75rem 0.4rem 4.5rem;
    font-size: 1.6rem;
    line-height: 2.5rem;
    white-space: nowrap;
  }

  /* The words of a total still loading are wider than the figure: smaller, so they stay clear of the title. */
  .pay-total:first-child .pay-total__loading {
    gap: 0.35rem;
    font-size: 0.8rem;
  }

  .pay-total:first-child .pay-total__loading ion-spinner {
    width: 1.2rem;
    height: 1.2rem;
  }

  .pay-part,
  .pay-remaining {
    margin-top: 0;
  }

  .pay,
  .pay :deep(.checkout-tender) {
    --ep-touch-lg: var(--ep-touch-min, 48px);
    gap: 0.4rem;
  }
}

/* From 821 px, two columns as on Square or Shopify POS: the figure and what the sale is on the left, the
   method, the amount and the keypad on the right, from the figure down to the foot. Each column scrolls
   on its own; `.pay` steps aside so its two groups are the grid's items. */
@media (min-width: 821px) {
  .sale-checkout {
    display: grid;
    grid-template-areas:
      'head head'
      'top tender'
      'side tender'
      'foot foot';
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    overflow: hidden;
  }

  .sheet-h {
    grid-area: head;
  }

  .sheet-top {
    grid-area: top;
  }

  .pay {
    display: contents;
  }

  .pay-side {
    grid-area: side;
    min-height: 0;
    overflow: auto;
    padding: 0 1rem 0.75rem;
  }

  .pay-tender {
    grid-area: tender;
    min-height: 0;
    overflow: auto;
    padding: 0 1rem 0.75rem;
    border-left: 1px solid var(--ion-border-color, #e6e3db);
  }

  .sheet-foot {
    grid-area: foot;
    position: static;
  }
}
</style>
