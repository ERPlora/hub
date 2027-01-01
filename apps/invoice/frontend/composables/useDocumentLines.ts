// The lines of a document, the same in «New manual invoice» (INVOICE-F03) and on the quote's sheet (INVOICE-F36). The
// rate of a line is named by the tax of the business's territory, as Taxes publishes it, and a new line
// starts at its general rate (the line defaults of its sheet's `reads`), both followed live (TAX-F11); a line still at the
// rate it started with follows the territory's answer, a rate the person typed stays, and an item of the catalog takes its
// tax category's on the document's date (`useCategoryRates`). No price is read before the
// business answers its money: until then «12,50 zł» is not an amount and «1234» would be read with two decimals,
// whatever its currency counts (hub#907).
import { useLive } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import { useTaxKind } from '../../../tax/frontend/composables/useTaxName';
import { blankItem, blankLine, type DraftLine, linePayload, linesReady, unreadablePrice } from '../components/lines';
import { amountProblem, type Money, typedRate, useBusinessMoney } from '../lib/format';
import type { SheetReads } from '../lib/sheetReads';
import type { ManualLineIn } from '../../../../frontend/generated/operation-types/invoice';
import { type PricedOn, useCategoryRates } from './useCategoryRates';
import { useLocale, useT } from './useT';

/** `rows` in place of `lines`: each with the uid of the line at its place, and one past them with a uid above all of theirs. */
function inPlaceOf(rows: readonly DraftLine[], lines: readonly DraftLine[]): DraftLine[] {
  const top = Math.max(0, ...lines.map((line) => line.uid));
  return rows.map((row, index) => ({ ...row, uid: lines[index]?.uid ?? top + index + 1 - lines.length }));
}

export function useDocumentLines(reads: SheetReads, pricedOn: PricedOn = () => '') {
  const t = useT();
  const locale = useLocale();
  /** The tax a typed rate is declared with (the business territory's, from Taxes) and its general rate. */
  const tax = useTaxKind();
  const defaults = useLive(reads.lineDefaults, () => ({}));
  const defaultRate = computed(() => typedRate(defaults.data.value?.tax_rate ?? null, locale.value));
  /** The business's money: each price is read in it (its symbol is no part of it; its own decimals). */
  const money = useBusinessMoney();
  const lines = shallowRef<DraftLine[]>([blankLine(1)]);
  const { rates, pending, settled } = useCategoryRates(reads.categoryRates, lines, pricedOn);
  /** The form's own refusal (a price that cannot be read), before anything is sent. */
  const refused = shallowRef<string | null>(null);

  watch(defaultRate, (now, before) => {
    lines.value = lines.value.map((line) => (line.kind === 'item' && !line.taxCategoryKey && line.taxRate === before ? { ...line, taxRate: now } : line));
  });

  /** One blank line at the territory's rate known now. */
  const blank = (): DraftLine[] => [blankLine(1, defaultRate.value)];
  const ready = computed(() => !!money.value && linesReady(lines.value, locale.value));
  /** Without the territory's general rate a line starts blank: the person types it. */
  const territoryUnknown = computed(() => (defaults.error.value ? t('invoice.create.defaultsFailed') : null));

  /** The lines the form starts again with: `from`, or one blank line. Each row of `from` keeps the uid of the row at its
   *  place, so what points at a row by its uid, such as the section rows proposed by the assistant wait in, still finds
   *  it once a save reloads the sheet; the rows a save gives back come in the order they were sent. */
  function reset(from?: DraftLine[]): void {
    lines.value = from ? inPlaceOf(from, lines.value) : blank();
    refused.value = null;
  }

  /** Which line has a price that cannot be read in `business`, and why. */
  function priceRefusal(business: Money): string | null {
    const line = unreadablePrice(lines.value, business);
    if (line === null) return null;
    const problem = amountProblem(lines.value[line - 1].price, { t, locale: locale.value, money: business });
    return t('invoice.create.unreadablePrice', { line, problem });
  }

  /** The lines as a command takes them, each price in minor units of the business's money; `null` while the money is
   *  unknown or a price cannot be read (then `refused` names its line). The blank items leave the sheet first, so what
   *  is sent is the sheet row for row: a refusal names a row, and a save reloads the rows, by their place. */
  function payload(): ManualLineIn[] | null {
    const business = money.value;
    if (!business) return null;
    if (lines.value.some(blankItem)) lines.value = lines.value.filter((line) => !blankItem(line));
    refused.value = priceRefusal(business);
    return refused.value ? null : lines.value.map((line) => linePayload(line, locale.value, business));
  }

  return { reads, tax, defaultRate, money, lines, rates, pending, settled, refused, ready, territoryUnknown, blank, reset, payload };
}

export type DocumentLines = ReturnType<typeof useDocumentLines>;
