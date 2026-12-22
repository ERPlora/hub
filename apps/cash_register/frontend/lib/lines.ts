// How a line of a shift reads (CASH_REGISTER-F11): a sale is named by its document (with the number Invoicing gave it
// or, while it has none, the sale's), a void and a refund by theirs, and a line written by hand shows its concept; the
// payment method is the name the server says, in the reader's language, and a line without one reads its kind. A line another app recorded (Tips, F18) has that app as
// its type, as the server names it: it is neither cash in nor cash out by hand.
import type { MethodType } from '../operations/fields';
import type { MovementRow } from '../operations/movements';

type Translate = (key: string, named?: Record<string, unknown>) => string;

/** The concept of a line: its document for a sale line, what was typed for one written by hand. */
export function conceptOf(row: Pick<MovementRow, 'type' | 'description' | 'sale_number' | 'document_number' | 'document_type'>, t: Translate): string {
  if (row.type === 'in' || row.type === 'out') return row.description;
  const number = row.document_number || row.sale_number;
  const document = number
    ? t(row.document_type === 'invoice' ? 'cash_register.concept.invoice' : 'cash_register.concept.ticket', { number })
    : t('cash_register.concept.saleUnnumbered');
  if (row.type === 'void') return t('cash_register.concept.voidOf', { document });
  if (row.type === 'refund') return t('cash_register.concept.refundOf', { document });
  return document;
}

/** The payment method of a line as the person reads it. */
export function methodOf(row: { method_type: MethodType; method_name: string }, t: Translate): string {
  return row.method_name || t(`cash_register.methods.${row.method_type}`);
}

/** The type of a line as the person reads it: the app that recorded it, or its own type. */
export function typeOf(row: Pick<MovementRow, 'type' | 'app_name'>, t: Translate): string {
  return row.app_name || t(`cash_register.types.${row.type}`);
}
