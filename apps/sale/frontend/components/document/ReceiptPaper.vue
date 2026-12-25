<script setup lang="ts">
// The ticket of a sale as it prints (SALE-F29; the old `ok-receipt`, thermal paper 80 mm; a sale
// charged as a full invoice is titled «Invoice» and numbered «No.» instead of «Receipt»): the business as
// the server names it (`sale.letterhead.get`, hub#458: name, lines and tax ID; RD 1619/2012 art. 7),
// «DUPLICATE» on a reprint, the number with the date and time — the number Invoicing gave its ticket or
// invoice in the very charge («Invoice FACT-2026-000012»), the sale's own only while it has none, and
// then «Fiscal document pending» under it, so the paper never poses as issued —, the customer (on a full
// invoice, with the tax ID and address it was issued to: art. 6), the lines
// («qty × unit price», «0,5 kg × 32,00 € / kg» by the kilo, a gift «(On the house)», a line a voucher paid «Already paid · <voucher>»
// (SALE-F27), the note), «Subtotal», a VAT row per fiscal key from the sale's breakdown (an
// exempt key names its cause), «TOTAL», the payment rows, a tip charged with them and «Change», the discount already
// applied and the fiscal QR and the footer. Every figure is the server's; this only lays them out. The fiscal QR is
// VeriFactu's (VERIFACTU-F19): «Tax QR:» over it, «VERI*FACTU» under it and how to check the ticket or
// the invoice at the AEAT — its CSV once the AEAT answered. A ticket that carries its code adds a second QR after
// it, the page where its customer asks for the full invoice (INVOICE-F04), with the code under it to type.
// `printPaper` prints a copy of this very element.
import { formatDateTime, PaperQrImage } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../../composables/useT';
import { taxRow } from '../../lib/breakdown';
import type { ReceiptClaim } from '../../composables/useReceiptClaim';
import { dishLabel } from '../../lib/comboChoice';
import { formatMoney, moneyOf, perUnitPrice, quantityWithUnit } from '../../lib/format';
import type { LetterheadOut, SaleOut } from '../../operations/sales';
import type { SettingsOut } from '../../operations/settings';
import type { FiscalRecord } from '../../../../invoice/frontend/components/FiscalRecordFollower.vue';
import '../../../../../base/frontend/lib/print-no-page-margin.css';
import { useBusinessZone } from '../../../../../base/frontend/lib/zone';

const props = withDefaults(
  defineProps<{
    sale: SaleOut;
    /** The business on this paper (`sale.letterhead.get`). */
    letterhead: LetterheadOut;
    /** The receipt settings (`sale.pos_settings.get`); none = no footer. */
    settings?: Pick<SettingsOut, 'receipt_footer'> | null;
    /** A reprint: «DUPLICATE» on top. */
    duplicate?: boolean;
    /** VeriFactu's record of its fiscal document; none = no fiscal QR. */
    record?: Pick<FiscalRecord, 'qr_svg' | 'qr_url' | 'csv'> | null;
    /** The QR to ask for the full invoice, drawn; none = no second QR. */
    claim?: ReceiptClaim | null;
  }>(),
  { settings: null, duplicate: false, record: null, claim: null },
);

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();

/** The taxes the paper names short («IVA 10 %»); any other keeps the label its rule gave it. */
const TAX_NAMES = new Set(['vat', 'surcharge', 'igic', 'ipsi']);

const money = (cents: number): string => formatMoney(cents, locale.value, moneyOf(props.sale));

const when = computed(() => formatDateTime(props.sale.created_at, locale.value, { timeZone: zone.value }));
/** A sale charged as a full invoice says so on top and is numbered «No.», never «Receipt». */
const isInvoice = computed(() => props.sale.document_type === 'invoice');
/** The fiscal number Invoicing gave it («FACT-2026-000012»); the sale's own while it has none. */
const fiscalNumber = computed(() => props.sale.invoice_number || '');
const shownNumber = computed(() => fiscalNumber.value || props.sale.number);
const numberLabel = computed(() => {
  if (!isInvoice.value) return t('sale.document.receipt');
  return fiscalNumber.value ? t('sale.document.invoice') : t('sale.document.number');
});

/** A dish of a menu split per dish (SALE-F12): the menu's lines carry its product; one in one line does not. */
const isDishPart = (line: SaleOut['lines'][number]) => !!line.combo_id && line.product_id !== null;
const menuOf = (line: SaleOut['lines'][number]) => `${line.order_line_id}:${line.combo_id}`;

/** A dish of a split menu says the units the customer took before its name, as a menu's dishes do («2× Green tea»);
 *  any other line, its name. */
const lineName = (line: SaleOut['lines'][number]) =>
  isDishPart(line) ? dishLabel({ product_name: line.name, quantity: Number(line.quantity) }) : line.name;

const lines = computed(() =>
  props.sale.lines.map((line, index) => ({
    id: line.id,
    // An option of another tax category hangs under its dish (SALE-F11): «+ <option>».
    name: `${line.parent_line_id ? '+ ' : ''}${line.is_gift ? `${lineName(line)} ${t('sale.document.gift')}` : lineName(line)}`,
    // The dishes of a split menu hang under its name, printed once over the first of them (SALE-F12).
    child: !!line.parent_line_id || isDishPart(line),
    head:
      isDishPart(line) && (index === 0 || menuOf(props.sale.lines[index - 1]) !== menuOf(line)) ? line.combo_name : '',
    // A menu in one line prints each of its dishes on a line of its own under it.
    dishes: line.combo_id && !isDishPart(line) ? line.components.map(dishLabel) : [],
    options: line.modifiers.join(', '),
    // A dish of a split menu has no price of the carte: its price is its share of the menu's.
    detail: isDishPart(line)
      ? ''
      : `${quantityWithUnit(line.quantity, line.unit, locale.value)} × ${perUnitPrice(money(line.unit_price), line, locale.value)}`,
    note: line.notes.trim(),
    voucher: line.paid_by_voucher ? t('sale.document.paidWithVoucher', { name: line.voucher_name }) : '',
    // In the prices' mode, as its price: without VAT, its base, and the VAT goes under the subtotal (SALE-F34).
    amount: money(props.sale.tax_included ? line.line_total : line.net_amount),
  })),
);

const taxWords = computed(() => ({
  locale: locale.value,
  taxName: (label: string) => (TAX_NAMES.has(label) ? t(`sale.document.taxes.${label}`) : label),
  qualification: (kind: string) => t(`sale.document.qualification.${kind}`),
}));
const taxes = computed(() =>
  props.sale.breakdown.map((row) => ({ ...taxRow(row, taxWords.value), amount: money(row.tax) })),
);

/** The payment block, in order: what each tender took; what other apps added to the tenders (a tip), one row per name
 *  with the sum of all of them, outside the sale's totals; and the change, which a cash tender always says, 0 included. */
const paymentRows = computed(() => {
  const tenders = [...props.sale.payments].sort((a, b) => a.position - b.position);
  const added = new Map<string, number>();
  for (const { extra, extra_label: label } of tenders) if (extra > 0) added.set(label, (added.get(label) ?? 0) + extra);
  const change = tenders.some((payment) => payment.method_type === 'cash')
    ? [{ id: 'change', label: t('sale.document.change'), amount: money(props.sale.change_total) }]
    : [];
  return [
    ...tenders.map((payment) => ({ id: payment.id, label: payment.method_name, amount: money(payment.tendered || payment.amount) })),
    ...[...added].map(([label, amount]) => ({ id: `added-${label}`, label, amount: money(amount) })),
    ...change,
  ];
});

/** Under the QR: the AEAT's CSV once it answered, else how to check what the customer holds. */
const qrHint = computed(() => {
  if (!props.record) return '';
  if (props.record.csv) return t('sale.document.qr.csv', { csv: props.record.csv });
  return isInvoice.value ? t('sale.document.qr.checkInvoice') : t('sale.document.qr.checkReceipt');
});

/** The QRs of the paper, in order: VeriFactu's, to check the document at the AEAT, and the one to ask for the full
 *  invoice, whose address goes under it as text when it could not be drawn. */
const qrs = computed(() => [
  ...(props.record
    ? [{ id: 'sale-receipt-qr', heading: t('sale.document.qr.label'), image: props.record.qr_svg, alt: t('sale.document.qr.alt'), mark: 'VERI*FACTU', hint: qrHint.value, code: false }]
    : []),
  ...(props.claim
    ? [{ id: 'sale-receipt-claim', heading: t('sale.document.claim.note'), image: props.claim.image, alt: t('sale.document.claim.alt'), mark: '', hint: props.claim.image ? props.claim.code : props.claim.url, code: true }]
    : []),
]);

const footer = computed(() =>
  [
    props.sale.discount_amount > 0 ? t('sale.document.discountApplied', { amount: money(props.sale.discount_amount) }) : '',
    (props.settings?.receipt_footer ?? '').trim(),
  ].filter(Boolean),
);
</script>

<template>
  <article
    class="sale-receipt"
    data-testid="sale-receipt"
  >
    <div
      v-if="duplicate"
      class="sale-receipt__duplicate"
      data-testid="sale-receipt-duplicate"
    >
      {{ $t('sale.document.duplicate') }}
    </div>
    <div
      v-if="isInvoice"
      class="sale-receipt__title"
      data-testid="sale-receipt-title"
    >
      {{ $t('sale.document.invoice') }}
    </div>
    <header class="sale-receipt__center">
      <div
        class="sale-receipt__name"
        data-testid="sale-receipt-name"
      >
        {{ letterhead.name }}
      </div>
      <div
        v-for="(text, index) in letterhead.lines"
        :key="index"
        class="sale-receipt__small"
        data-testid="sale-receipt-address"
      >
        {{ text }}
      </div>
      <div
        v-if="letterhead.tax_id"
        class="sale-receipt__small"
        data-testid="sale-receipt-tax-id"
      >
        {{ $t('sale.document.taxId', { id: letterhead.tax_id }) }}
      </div>
    </header>
    <hr class="sale-receipt__rule">
    <div class="sale-receipt__meta">
      <span data-testid="sale-receipt-number">{{ numberLabel }}: <strong class="sale-receipt__number">{{ shownNumber }}</strong></span>
      <span data-testid="sale-receipt-datetime">{{ when }}</span>
    </div>
    <div
      v-if="sale.invoice_status === 'pending'"
      class="sale-receipt__meta"
    >
      <strong data-testid="sale-receipt-pending">{{ $t('sale.document.paperPending') }}</strong>
    </div>
    <div
      v-if="sale.customer_name"
      class="sale-receipt__meta"
    >
      <span data-testid="sale-receipt-customer">{{ $t('sale.document.customer') }}: {{ sale.customer_name }}</span>
    </div>
    <template v-if="isInvoice">
      <div
        v-if="sale.customer_tax_id"
        class="sale-receipt__meta"
      >
        <span data-testid="sale-receipt-customer-tax-id">{{ $t('sale.document.taxId', { id: sale.customer_tax_id }) }}</span>
      </div>
      <div
        v-if="sale.customer_address"
        class="sale-receipt__meta"
      >
        <span data-testid="sale-receipt-customer-address">{{ $t('sale.document.customerAddress', { address: sale.customer_address }) }}</span>
      </div>
    </template>
    <hr class="sale-receipt__rule">
    <table
      v-if="lines.length"
      class="sale-receipt__lines"
    >
      <thead>
        <tr data-testid="sale-receipt-head">
          <th>{{ $t('sale.document.item') }}</th>
          <th class="sale-receipt__num">
            {{ $t('sale.document.amount') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <template
          v-for="line in lines"
          :key="line.id"
        >
          <tr
            v-if="line.head"
            data-testid="sale-receipt-menu-head"
          >
            <td
              class="sale-receipt__line-name"
              colspan="2"
            >
              {{ line.head }}
            </td>
          </tr>
          <tr data-testid="sale-receipt-line">
            <td
              class="sale-receipt__line-name"
              :class="{ 'sale-receipt__line-name--child': line.child }"
            >
              <div>{{ line.name }}</div>
              <div
                v-if="line.detail"
                class="sale-receipt__detail"
              >
                {{ line.detail }}
              </div>
              <div
                v-for="(dish, at) in line.dishes"
                :key="at"
                class="sale-receipt__detail sale-receipt__dish"
                data-testid="sale-receipt-dish"
              >
                {{ dish }}
              </div>
              <div
                v-if="line.options"
                class="sale-receipt__detail"
                data-testid="sale-receipt-options"
              >
                {{ line.options }}
              </div>
              <div
                v-if="line.voucher"
                class="sale-receipt__detail"
                data-testid="sale-receipt-voucher"
              >
                {{ line.voucher }}
              </div>
              <div
                v-if="line.note"
                class="sale-receipt__note written-lines"
              >
                {{ line.note }}
              </div>
            </td>
            <td class="sale-receipt__num">
              {{ line.amount }}
            </td>
          </tr>
        </template>
      </tbody>
    </table>
    <div
      v-else
      class="sale-receipt__center sale-receipt__small"
      data-testid="sale-receipt-no-lines"
    >
      {{ $t('sale.document.noLines') }}
    </div>
    <hr class="sale-receipt__rule">
    <table class="sale-receipt__totals">
      <tbody>
        <tr data-testid="sale-receipt-total-row">
          <td>{{ $t('sale.document.subtotal') }}</td>
          <td class="sale-receipt__num">
            {{ money(sale.subtotal) }}
          </td>
        </tr>
        <tr
          v-for="tax in taxes"
          :key="tax.key"
          data-testid="sale-receipt-total-row"
        >
          <td>{{ tax.label }}</td>
          <td class="sale-receipt__num">
            {{ tax.amount }}
          </td>
        </tr>
        <tr
          class="sale-receipt__grand"
          data-testid="sale-receipt-total-row"
        >
          <td>{{ $t('sale.document.total') }}</td>
          <td class="sale-receipt__num">
            {{ money(sale.total) }}
          </td>
        </tr>
        <tr
          v-for="row in paymentRows"
          :key="row.id"
          class="sale-receipt__pay"
          data-testid="sale-receipt-total-row"
        >
          <td>{{ row.label }}</td>
          <td class="sale-receipt__num">
            {{ row.amount }}
          </td>
        </tr>
      </tbody>
    </table>
    <template
      v-for="qr in qrs"
      :key="qr.id"
    >
      <hr class="sale-receipt__rule">
      <div
        class="sale-receipt__qr"
        :data-testid="qr.id"
      >
        <div class="sale-receipt__center">
          {{ qr.heading }}
        </div>
        <PaperQrImage
          v-if="qr.image"
          :src="qr.image"
          :alt="qr.alt"
        />
        <div
          v-if="qr.mark"
          class="sale-receipt__center sale-receipt__qr-mark"
        >
          {{ qr.mark }}
        </div>
        <div
          :class="['sale-receipt__center', qr.code ? 'sale-receipt__qr-code' : 'sale-receipt__qr-hint']"
          :data-testid="`${qr.id}-hint`"
        >
          {{ qr.hint }}
        </div>
      </div>
    </template>
    <template v-if="footer.length">
      <hr class="sale-receipt__rule">
      <div
        v-for="(text, index) in footer"
        :key="index"
        class="sale-receipt__center sale-receipt__footer"
        data-testid="sale-receipt-footer"
      >
        {{ text }}
      </div>
    </template>
  </article>
</template>

<style scoped>
/* The old `ok-receipt`: thermal paper (80 mm), black on white whatever the theme, monospace with
   tabular figures so the amounts line up. */
.sale-receipt {
  box-sizing: border-box;
  width: 80mm;
  max-width: 100%;
  margin: 0 auto;
  padding: 4mm 3mm;
  background: #fff;
  color: #000;
  font-family: 'Roboto Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 1.45;
  font-variant-numeric: tabular-nums;
}
.sale-receipt__center {
  text-align: center;
}
.sale-receipt__duplicate {
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  margin-bottom: 2mm;
}
/* The document's title (a full invoice), as the old paper titled what is not a plain ticket. */
.sale-receipt__title {
  text-align: center;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 1mm;
}
.sale-receipt__name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.sale-receipt__small {
  font-size: 10px;
}
.sale-receipt__rule {
  border: none;
  border-top: 1px dashed #000;
  margin: 2mm 0;
}
/* The number and the date share a row while they fit; when they do not (80 mm hold «Receipt: TICKET-2026-000004»
   or «Nov 3, 2026, 2:08 PM», not both), the date wraps to the paper's next line, with no blank row between. */
.sale-receipt__meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 0.5rem;
  font-size: 10px;
}
/* A fiscal number reads as one: it never breaks at its hyphens («TICKET-2026-» / «000004», hub#695). */
.sale-receipt__number {
  white-space: nowrap;
}
.sale-receipt__line-name--child {
  padding-left: 0.75rem;
}
.sale-receipt__dish {
  padding-left: 0.75rem;
}
.sale-receipt__lines,
.sale-receipt__totals {
  width: 100%;
  border-collapse: collapse;
}
.sale-receipt__lines th,
.sale-receipt__lines td,
.sale-receipt__totals td {
  padding: 0.3mm 0;
  vertical-align: top;
}
.sale-receipt__lines thead th {
  font-size: 9px;
  text-transform: uppercase;
  text-align: left;
  border-bottom: 1px solid #000;
}
.sale-receipt__num,
.sale-receipt__lines th.sale-receipt__num {
  text-align: right;
  white-space: nowrap;
}
.sale-receipt__line-name {
  word-break: break-word;
}
.sale-receipt__detail {
  font-size: 9px;
  opacity: 0.85;
}
.sale-receipt__note {
  font-size: 9px;
  padding-left: 2mm;
  opacity: 0.8;
}
.sale-receipt__grand td {
  font-size: 14px;
  font-weight: 700;
  padding-top: 1mm;
}
.sale-receipt__pay td {
  font-size: 10px;
}
.sale-receipt__qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
}
.sale-receipt__qr-mark {
  font-weight: 700;
}
.sale-receipt__qr-hint {
  font-size: 0.85em;
}
/* The code to type when the camera cannot read the QR: bold, and an address that does not fit breaks anywhere. */
.sale-receipt__qr-code {
  font-weight: 700;
  overflow-wrap: anywhere;
}
.sale-receipt__footer {
  font-size: 10px;
  white-space: pre-line;
}
</style>
