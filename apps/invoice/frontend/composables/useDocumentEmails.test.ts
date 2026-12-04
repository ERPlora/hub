// What the page of an invoice or of a quote says of its emails (INVOICE-F26, F34): the address it proposes, each email
// as a fact and the last one when it did not leave, followed live with the document's own operation.
import { describe, expect, it } from 'vitest';

import { mountComposable } from '../__tests__/mount-invoice';
import type { DocumentFact } from '../components/DocumentFacts.vue';
import type { DocumentKind } from '../lib/emails';
import type { InvoiceEmailOut } from '../operations/emails';
import { useDocumentEmails } from './useDocumentEmails';

const SENT: InvoiceEmailOut = { id: 'e1', to: 'ana@example.com', status: 'sent', requested_at: '2026-11-24T11:00:00Z', sent_at: '2026-11-24T11:00:05Z', reason: '' };
const FAILED: InvoiceEmailOut = { ...SENT, id: 'e2', status: 'failed', sent_at: null, reason: 'That address does not accept the email.' };

async function setup(kind: DocumentKind, locale: 'en' | 'es' = 'en') {
  let emails!: ReturnType<typeof useDocumentEmails>;
  const m = await mountComposable(() => {
    emails = useDocumentEmails(kind, () => 'd1');
  }, { locale });
  await m.live();
  const fact = (): DocumentFact | null => emails.fact.value;
  return { ...m, emails: () => emails, fact };
}

describe('useDocumentEmails', () => {
  it.each([
    ['invoice', 'invoice.email.list', { invoice_id: 'd1' }],
    ['quote', 'invoice.quote_email.list', { quote_id: 'd1' }],
  ] as const)('follows the emails of an %s by its id', async (kind, op, params) => {
    const s = await setup(kind);
    expect(s.params(op)).toEqual([params]);
  });

  it('before they come and with none, proposes nothing and says nothing', async () => {
    const s = await setup('quote');
    expect([s.emails().proposed.value, s.fact(), s.emails().unsent.value]).toEqual(['', null, null]);
    await s.result('invoice.quote_email.list', { customer_email: null, emails: [] });
    expect([s.emails().proposed.value, s.fact(), s.emails().unsent.value]).toEqual(['', null, null]);
  });

  it('proposes the customer’s email and says each email, the newest first', async () => {
    const s = await setup('quote');
    await s.result('invoice.quote_email.list', { customer_email: 'ana@example.com', emails: [FAILED, SENT] });
    expect(s.emails().proposed.value).toBe('ana@example.com');
    expect(s.fact()?.key).toBe('emailed');
    expect(s.fact()?.label).toBe('Email');
    expect(s.fact()?.value?.[0]).toBe('Not sent to ana@example.com');
    expect(s.fact()?.value?.[1]).toMatch(/^Sent to ana@example\.com on .*2026/);
    expect(s.emails().unsent.value).toEqual(FAILED);
  });

  it('offers the business’s own addresses it may leave from, none until they come', async () => {
    const s = await setup('invoice');
    expect(s.emails().senders.value).toEqual([]);
    await s.result('invoice.email.list', { customer_email: '', emails: [], senders: ['citas@salon.example'] });
    expect(s.emails().senders.value).toEqual(['citas@salon.example']);
  });

  it('a quote says it in its own words', async () => {
    const s = await setup('quote', 'es');
    await s.result('invoice.quote_email.list', { customer_email: '', emails: [FAILED, SENT] });
    expect(s.fact()?.value?.[0]).toBe('No enviado a ana@example.com');
    expect(s.fact()?.value?.[1]).toMatch(/^Enviado a ana@example\.com el /);
  });

  it('an invoice, in its own', async () => {
    const s = await setup('invoice', 'es');
    await s.result('invoice.email.list', { customer_email: '', emails: [FAILED] });
    expect(s.fact()?.value).toEqual(['No enviada a ana@example.com']);
  });
});
