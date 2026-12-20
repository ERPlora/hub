// What the page of an invoice or of a quote says of its emails (INVOICE-F26, F34): the address it proposes, each email
// as a fact and the last one when it did not leave, followed live with the document's own operation; and each email that
// kept the PDF it carried downloads it (INVOICE-F43).
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FAILED, SENT } from '../__tests__/emails';
import { flush, mountComposable } from '../__tests__/mount-invoice';
import type { DocumentFact, FactLine } from '../components/DocumentFacts.vue';
import type { DocumentKind } from '../lib/emails';
import { browserDownloads, outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { useDocumentEmails } from './useDocumentEmails';

const FILE = { filename: 'PRE-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 sent') };

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
});

async function setup(kind: DocumentKind, locale: 'en' | 'es' = 'en') {
  let emails!: ReturnType<typeof useDocumentEmails>;
  const m = await mountComposable(() => {
    emails = useDocumentEmails(kind, () => 'd1');
  }, { locale });
  await m.live();
  const fact = (): DocumentFact | null => emails.fact.value;
  const lines = (): FactLine[] => (fact()?.value ?? []) as FactLine[];
  const texts = (): string[] => lines().map((line) => line.text);
  return { ...m, emails: () => emails, fact, lines, texts };
}

/** The emails of `kind`, the addresses the page asks for and what the server answers each copy with. */
async function listed(kind: DocumentKind, emails: object[], answer: () => Response = () => Response.json(FILE), locale: 'en' | 'es' = 'en') {
  const s = await setup(kind, locale);
  await s.result(kind === 'quote' ? 'invoice.quote_email.list' : 'invoice.email.list', { customer_email: '', emails });
  const asked: URL[] = [];
  s.net.onApi(({ url }) => {
    asked.push(new URL(url, 'http://localhost'));
    return answer();
  });
  const press = async (index: number) => {
    s.lines()[index].action?.press();
    await flush();
    await flush();
  };
  return { ...s, asked, press };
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
    expect(s.texts()[0]).toBe('Not sent to ana@example.com');
    expect(s.texts()[1]).toMatch(/^Sent to ana@example\.com on .*2026/);
    expect(s.emails().unsent.value).toEqual(FAILED);
  });

  it('offers the business’s own addresses it may leave from, none until they come', async () => {
    const s = await setup('invoice');
    expect(s.emails().senders.value).toEqual([]);
    await s.result('invoice.email.list', { customer_email: '', emails: [], senders: ['citas@salon.example'] });
    expect(s.emails().senders.value).toEqual(['citas@salon.example']);
  });

  it('offers the people of the business it may go to from ERPlora’s address, none until they come', async () => {
    const s = await setup('invoice');
    expect(s.emails().recipients.value).toEqual([]);
    const eva = { name: 'Eva', email: 'eva@salon.example' };
    await s.result('invoice.email.list', { customer_email: '', emails: [], senders: [], recipients: [eva] });
    expect(s.emails().recipients.value).toEqual([eva]);
  });

  it('a quote says it in its own words', async () => {
    const s = await setup('quote', 'es');
    await s.result('invoice.quote_email.list', { customer_email: '', emails: [FAILED, SENT] });
    expect(s.texts()[0]).toBe('No enviado a ana@example.com');
    expect(s.texts()[1]).toMatch(/^Enviado a ana@example\.com el /);
  });

  it('an invoice, in its own', async () => {
    const s = await setup('invoice', 'es');
    await s.result('invoice.email.list', { customer_email: '', emails: [FAILED] });
    expect(s.texts()).toEqual(['No enviada a ana@example.com']);
  });

  it('only an email that kept its PDF offers it, by its icon named «Download the sent PDF»', async () => {
    const s = await listed('invoice', [FAILED, SENT, { ...SENT, id: 'e3', copied: false }]);
    expect(s.lines().map((line) => line.action?.label ?? null)).toEqual([null, 'Download the sent PDF', null]);
    expect(s.lines()[1].action?.icon).toBe('ion:download-outline');
  });

  it.each([
    ['invoice', '/api/invoice/emails/copy', { invoice_id: 'd1', email_id: 'e3' }],
    ['quote', '/api/invoice/quote_emails/copy', { quote_id: 'd1', email_id: 'e3' }],
  ] as const)('an %s’s line downloads the copy of its own email, under the name it went with', async (kind, path, query) => {
    const s = await listed(kind, [{ ...SENT, id: 'e3' }, SENT]);
    const saved = browserDownloads();
    await s.press(0);
    expect(s.asked.map((url) => [url.pathname, Object.fromEntries(url.searchParams)])).toEqual([[path, query]]);
    expect(saved.map((file) => file.name)).toEqual(['PRE-2026-000001.pdf']);
    expect(await saved[0].blob.text()).toBe('%PDF-1.7 sent');
  });

  it('while one is being made, every line’s button waits', async () => {
    let answer: (response: Response) => void = () => {};
    const s = await setup('quote');
    await s.result('invoice.quote_email.list', { customer_email: '', emails: [{ ...SENT, id: 'e3' }, SENT] });
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    browserDownloads();
    s.lines()[0].action?.press();
    await flush();
    expect(s.lines().map((line) => line.action?.disabled)).toEqual([true, true]);
    answer(Response.json(FILE));
    await flush();
    await flush();
    expect(s.lines().map((line) => line.action?.disabled)).toEqual([false, false]);
  });

  it('one that left without its copy says why under it, in the words the server gives, and offers nothing', async () => {
    const s = await listed('quote', [{ ...SENT, copied: false, copy_error: 'No se guardó una copia del PDF.' }, SENT], undefined, 'es');
    expect(s.lines()[0].note).toBe('No se guardó una copia del PDF.');
    expect(s.lines()[0].action).toBeUndefined();
    expect(s.lines()[1].note).toBeFalsy();
  });

  it('a copy that cannot be read now says the server’s reason alone', async () => {
    const refusal = { error: { code: 'invoice.email_copy_unavailable', message: 'No se ha podido descargar el PDF enviado. Vuelve a intentarlo.' } };
    const s = await listed('invoice', [SENT], () => Response.json(refusal, { status: 503 }), 'es');
    await s.press(0);
    expect(toastError).toHaveBeenCalledExactlyOnceWith('No se ha podido descargar el PDF enviado. Vuelve a intentarlo.');
  });
});
