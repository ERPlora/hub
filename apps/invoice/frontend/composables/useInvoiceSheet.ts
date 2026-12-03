// The sheet of a new manual invoice (INVOICE-F03, F38): what is written on it (`useInvoiceDraft`), what its paper prints
// besides (`useSheetPaper`), its free blocks (no payment terms among them: an invoice says its payment itself), its
// heading by the type of its series, what it withholds and what is paid while it is written, and «Issue invoice».
import { computed } from 'vue';

import { withheldOf, withholdingOf } from '../lib/withholding';
import { useInvoiceDraft } from './useInvoiceDraft';
import { useInvoiceIssue } from './useInvoiceIssue';
import { useSheetBlocks } from './useSheetBlocks';
import { useSheetPaper } from './useSheetPaper';
import { useLocale, useT } from './useT';

export function useInvoiceSheet() {
  const t = useT();
  const locale = useLocale();
  const draft = useInvoiceDraft();
  const { terms } = draft;
  const { issuer, brand, figures, rateLabel } = useSheetPaper(draft.lines);
  const issue = useInvoiceIssue(draft);
  const sheet = useSheetBlocks({ blocks: draft.blocks, noteShown: draft.noteShown, notes: draft.notes }, { t });
  const heading = computed(() => t(terms.full.value ? 'invoice.paper.invoice' : 'invoice.paper.simplified'));

  const withheld = computed(() => {
    const rate = terms.full.value ? terms.withholding.value : null;
    const amount = withheldOf(figures.value.base, rate);
    const said = withholdingOf({ withholding_rate: rate ? String(rate) : null, withholding_amount: amount }, t, locale.value);
    return said && { ...said, payable: figures.value.total - amount };
  });

  return { draft, issuer, brand, figures, rateLabel, issue, sheet, heading, withheld };
}
