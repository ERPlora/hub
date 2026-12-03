// The lines of a document form, the same in «New manual invoice» (INVOICE-F03) and in the quote form (INVOICE-F28,
// F29). The rate of a line is named by the tax of the business's territory, as Taxes publishes it, and a new line
// starts at its general rate (`invoice.invoice.line_defaults`), both followed live (TAX-F11); a line still at the
// rate it started with follows the territory's answer, a rate the person typed stays. No price is read before the
// business answers its money: until then «12,50 zł» is not an amount and «1234» would be read with two decimals,
// whatever its currency counts (hub#907).
import { useLive } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import { useTaxKind } from '../../../tax/frontend/composables/useTaxName';
import { blankLine, type DraftLine, linePayload, linesReady, unreadablePrice } from '../components/lines';
import { typedRate, useBusinessMoney } from '../lib/format';
import type { ManualLineIn } from '../operations/invoices';
import { useLocale, useT } from './useT';

export function useDocumentLines() {
  const t = useT();
  const locale = useLocale();
  /** The tax a typed rate is declared with (the business territory's, from Taxes) and its general rate. */
  const tax = useTaxKind();
  const defaults = useLive('invoice.invoice.line_defaults', () => ({}));
  const defaultRate = computed(() => typedRate(defaults.data.value?.tax_rate ?? null, locale.value));
  /** The business's money: each price is read in it (its symbol is no part of it; its own decimals). */
  const money = useBusinessMoney();
  const lines = shallowRef<DraftLine[]>([blankLine(1)]);
  /** The form's own refusal (a price that is not an amount), before anything is sent. */
  const refused = shallowRef<string | null>(null);

  watch(defaultRate, (now, before) => {
    lines.value = lines.value.map((line) => (line.kind === 'item' && line.taxRate === before ? { ...line, taxRate: now } : line));
  });

  /** One blank line at the territory's rate known now. */
  const blank = (): DraftLine[] => [blankLine(1, defaultRate.value)];
  const ready = computed(() => !!money.value && linesReady(lines.value));
  /** Without the territory's general rate a line starts blank: the person types it. */
  const territoryUnknown = computed(() => (defaults.error.value ? t('invoice.create.defaultsFailed') : null));

  /** The lines the form starts again with: `from`, or one blank line. */
  function reset(from?: DraftLine[]): void {
    lines.value = from ?? blank();
    refused.value = null;
  }

  /** The lines as a command takes them, each price in minor units of the business's money; `null` while the money is
   *  unknown or a price is not an amount (then `refused` names its line). */
  function payload(): ManualLineIn[] | null {
    const business = money.value;
    if (!business) return null;
    const unreadable = unreadablePrice(lines.value, business);
    refused.value = unreadable === null ? null : t('invoice.create.notAnAmount', { line: unreadable });
    return refused.value ? null : lines.value.map((line) => linePayload(line, business));
  }

  return { tax, defaultRate, money, lines, refused, ready, territoryUnknown, blank, reset, payload };
}

export type DocumentLines = ReturnType<typeof useDocumentLines>;
