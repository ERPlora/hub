// How a line of a shift reads: its type (the app that recorded it, for another app's line: Tips, CASH_REGISTER-F18)
// and payment method in the reader's language and its concept —
// a sale is named by its document («Receipt 20261014-0007», «Invoice …»), a void «Void of …» and a refund
// «Refund of …»; a line written by hand shows what was typed. The payment method is the name the server says, already
// in the reader's language; a line without one (cash written by hand) says its kind.
import { describe, expect, it } from 'vitest';

import { conceptOf, methodOf, typeOf } from './lines';

const t = (key: string, named?: Record<string, unknown>) => (named ? `${key}(${Object.values(named).join(',')})` : key);

describe('conceptOf', () => {
  it('names a sale by its document, a void and a refund by theirs, and keeps a written concept', () => {
    const sale = { type: 'sale', description: '', sale_number: '20261014-0007', document_number: '', document_type: 'ticket' } as const;
    expect(conceptOf(sale, t)).toBe('cash_register.concept.ticket(20261014-0007)');
    expect(conceptOf({ ...sale, document_type: 'invoice' }, t)).toBe('cash_register.concept.invoice(20261014-0007)');
    expect(conceptOf({ ...sale, type: 'void' }, t)).toBe('cash_register.concept.voidOf(cash_register.concept.ticket(20261014-0007))');
    expect(conceptOf({ ...sale, type: 'refund' }, t)).toBe('cash_register.concept.refundOf(cash_register.concept.ticket(20261014-0007))');
    expect(conceptOf({ ...sale, sale_number: '' }, t)).toBe('cash_register.concept.saleUnnumbered');
    expect(conceptOf({ type: 'out', description: 'Bread supplier', sale_number: '', document_number: '', document_type: '' }, t)).toBe('Bread supplier');
  });
});

describe('conceptOf, with the document Invoicing issued', () => {
  const sale = { type: 'sale', description: '', sale_number: '20261014-0007', document_number: 'TICKET-2026-000002', document_type: 'ticket' } as const;

  it('names the sale, its void and its refund by the number of the document, never by the sale’s', () => {
    expect(conceptOf(sale, t)).toBe('cash_register.concept.ticket(TICKET-2026-000002)');
    expect(conceptOf({ ...sale, document_type: 'invoice', document_number: 'FACT-2026-000012' }, t)).toBe('cash_register.concept.invoice(FACT-2026-000012)');
    expect(conceptOf({ ...sale, type: 'void' }, t)).toBe('cash_register.concept.voidOf(cash_register.concept.ticket(TICKET-2026-000002))');
    expect(conceptOf({ ...sale, type: 'refund' }, t)).toBe('cash_register.concept.refundOf(cash_register.concept.ticket(TICKET-2026-000002))');
  });
});

describe('methodOf', () => {
  it('shows the name the server says, whatever its kind, and names a line without one by its kind', () => {
    expect(methodOf({ method_type: 'other', method_name: 'Pago online' }, t)).toBe('Pago online');
    expect(methodOf({ method_type: 'cash', method_name: 'Cash' }, t)).toBe('Cash');
    expect(methodOf({ method_type: 'other', method_name: 'Bizum' }, t)).toBe('Bizum');
    expect(methodOf({ method_type: 'cash', method_name: '' }, t)).toBe('cash_register.methods.cash');
  });
});

describe('typeOf', () => {
  it('names a line another app recorded by that app, and every other line by its type', () => {
    expect(typeOf({ type: 'in', app_name: 'Tips' }, t)).toBe('Tips');
    expect(typeOf({ type: 'out', app_name: 'Tips' }, t)).toBe('Tips');
    expect(typeOf({ type: 'in', app_name: '' }, t)).toBe('cash_register.types.in');
    expect(typeOf({ type: 'sale', app_name: '' }, t)).toBe('cash_register.types.sale');
  });
});
