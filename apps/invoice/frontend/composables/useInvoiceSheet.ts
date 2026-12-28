// The sheet of a new manual invoice (INVOICE-F03, F38), blank or written from an accepted or partially invoiced quote
// (`source`, INVOICE-F35): what is written on it (`useInvoiceDraft`), what its paper prints besides (`useSheetPaper`), its
// free blocks (no payment terms among them: an invoice says its payment itself), its heading by the type of its series,
// what it withholds and what is paid while it is written, its template (`useSheetTemplates`, INVOICE-F39; the quote's, and
// no other, on the one written from a quote), what the assistant proposes on it, waiting for the person
// (`useSheetProposals`, INVOICE-F40), and «Issue invoice», which converts the quote when there is one.
import { onPageReturn } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { withheldOf, withholdingOf } from '../lib/withholding';
import { useInvoiceDraft } from './useInvoiceDraft';
import { useInvoiceIssue } from './useInvoiceIssue';
import { useQuoteInvoice } from './useQuoteInvoice';
import { useSheetBlocks } from './useSheetBlocks';
import { useSheetPaper } from './useSheetPaper';
import { useSheetProposals } from './useSheetProposals';
import { useSheetTemplates } from './useSheetTemplates';
import { useLocale, useT } from './useT';

export function useInvoiceSheet(quoteId: () => string | undefined = () => undefined) {
  const t = useT();
  const locale = useLocale();
  const draft = useInvoiceDraft();
  const { terms } = draft;
  const { issuer, brand, logo, figures, rateLabel } = useSheetPaper(draft.lines);
  const id = quoteId();
  const source = id ? useQuoteInvoice(id, draft) : null;
  const issue = useInvoiceIssue(draft, source?.convert);
  const sheet = useSheetBlocks({ blocks: draft.blocks, noteShown: draft.noteShown, notes: draft.notes }, { t });
  const proposals = useSheetProposals({ lines: draft.lines, blocks: draft.blocks }, { t, locale: () => locale.value, document: 'invoice' });
  const quote = computed(() => source?.quote.value ?? null);
  const templates = useSheetTemplates(draft, { fresh: !source, fixed: !!source, own: () => quote.value?.template?.id, logo });
  const ready = computed(() => (source ? !!quote.value : templates.ready.value));
  const heading = computed(() => t(terms.full.value ? 'invoice.paper.invoice' : 'invoice.paper.simplified'));

  // Ionic keeps the page of a sheet left for another screen, and opening the sheet again shows that same one.
  onPageReturn(() => {
    issue.forget();
    proposals.clear();
    draft.clear();
    source?.again();
    templates.again();
  });

  const withheld = computed(() => {
    const rate = terms.full.value ? terms.withholding.value : null;
    const amount = withheldOf(figures.value.base, rate);
    const said = withholdingOf({ withholding_rate: rate ? String(rate) : null, withholding_amount: amount }, t, locale.value);
    return said && { ...said, payable: figures.value.total - amount };
  });

  return { draft, source, quote, ready, issuer, brand, figures, rateLabel, issue, sheet, proposals, templates, heading, withheld };
}
