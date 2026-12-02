// Types of the PDF operations of an invoice and of a quote, from apps/invoice/schemas/pdf.py, written by hand as `./fields.d.ts`.
import type { DocumentIn } from './invoices';
import type { QuoteRefIn } from './quotes';

export interface DocumentPdfOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.invoice.pdf': { input: DocumentIn; output: DocumentPdfOut };
    'invoice.quote.pdf': { input: QuoteRefIn; output: DocumentPdfOut };
  }
}
