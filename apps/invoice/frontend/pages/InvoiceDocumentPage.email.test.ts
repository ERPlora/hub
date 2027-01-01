// «Send by email» of the open invoice (INVOICE-F26): for whoever issues invoices, and what became of each email, with
// the PDF it carried to download (INVOICE-F43).
import { describe, expect, it } from 'vitest';

import SendEmailModal from '../components/SendEmailModal.vue';
import { FAILED, SENT } from '../__tests__/emails';
import { INVOICE, setup } from '../__tests__/invoice-document';
import { ACCOUNTANT, click, EMPLOYEE, flush, MANAGER, redNotices } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import type { InvoiceEmailOut } from '../../../../frontend/generated/operation-types/invoice';
import { browserDownloads, outOfTheAppAfterEach } from '../../../../base/frontend/__tests__/app-download';
import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

const LIST = 'invoice.email.list';
const COPY = { filename: 'FACT-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 sent') };

outOfTheAppAfterEach();

async function opened(emails: InvoiceEmailOut[] = [], options: Parameters<typeof setup>[0] = {}, customer_email: string | null = 'ana@example.com') {
  const s = await setup(options);
  await s.show(INVOICE);
  await s.result(LIST, { customer_email, emails });
  const said = () => s.wrapper.findAll('[data-testid="invoice-document-emailed"]').map((line) => plain(line.text()));
  const window = () => s.wrapper.findComponent(SendEmailModal);
  return { ...s, said, window };
}

describe('InvoiceDocumentPage: «Send by email»', () => {
  it('asks for the emails of this invoice', async () => {
    const s = await opened();
    expect(s.client.stream.subscriptions(LIST).map((call) => call.params)).toEqual([{ invoice_id: 'i1' }]);
  });

  it.each([['the manager', MANAGER], ['an employee', EMPLOYEE]])('is offered to %s', async (_who, session) => {
    const s = await opened([], { session });
    expect(accessibleName(s.find('invoice-document-email').element)).toBe('Send by email');
  });

  it('is not offered to whoever only reads, who sees what was sent', async () => {
    const s = await opened([SENT], { session: ACCOUNTANT });
    expect(s.find('invoice-document-email').exists()).toBe(false);
    expect(s.window().exists()).toBe(false);
    expect(s.said()).toHaveLength(1);
  });

  it('opens the window of this invoice with the customer’s email', async () => {
    const s = await opened();
    expect(s.window().props()).toMatchObject({ open: false, proposed: 'ana@example.com', document: { id: 'i1', number: 'FACT-2026-000001' } });
    await s.find('invoice-document-email').trigger('click');
    expect(s.window().props('open')).toBe(true);
  });

  it('offers the window the people of the business it may go to', async () => {
    const s = await setup();
    await s.show(INVOICE);
    const eva = { name: 'Eva', email: 'eva@salon.example' };
    await s.result(LIST, { customer_email: '', emails: [], senders: [], recipients: [eva] });
    expect(s.wrapper.findComponent(SendEmailModal).props('recipients')).toEqual([eva]);
  });

  it('proposes nothing to whoever does not see the customers’ contact details', async () => {
    const s = await opened([], {}, null);
    expect(s.window().props('proposed')).toBe('');
  });

  it('can be pressed before the emails came', async () => {
    const s = await setup();
    await s.show(INVOICE);
    await s.find('invoice-document-email').trigger('click');
    expect(s.wrapper.findComponent(SendEmailModal).props()).toMatchObject({ open: true, proposed: '' });
  });

  it('one never sent says nothing of emails', async () => {
    const s = await opened();
    expect(s.said()).toEqual([]);
    expect(s.find('invoice-document-email-failed').exists()).toBe(false);
  });

  it('says to whom and when each email was sent', async () => {
    const s = await opened([{ ...SENT, id: 'e3', to: 'luis@example.com', sent_at: '2026-11-25T09:30:00Z' }, SENT]);
    expect(s.said()[0]).toMatch(/^Sent to luis@example\.com on .*2026/);
    expect(s.said()[1]).toMatch(/^Sent to ana@example\.com on .*2026/);
  });

  it('follows an email on its way until it is sent', async () => {
    const s = await opened([{ ...SENT, status: 'queued', sent_at: null }]);
    expect(s.said()).toEqual(['Sending to ana@example.com…']);
    await s.result(LIST, { customer_email: '', emails: [SENT] }, {}, 2);
    expect(s.said()[0]).toMatch(/^Sent to ana@example\.com on /);
  });

  it('says why the last one did not leave, until another does', async () => {
    const s = await opened([FAILED, SENT]);
    const notice = s.find('invoice-document-email-failed');
    expect(notice.text()).toContain('The invoice was not sent by email');
    // A long address would not fit in the notice of a phone: the row below says it.
    expect(notice.text()).not.toContain('ana@example.com');
    expect(s.said()[0]).toBe('Not sent to ana@example.com');
    expect(notice.text()).toContain('That address does not accept the email.');
    expect(redNotices(s)).toBe(1);
    await s.result(LIST, { customer_email: '', emails: [SENT, FAILED] }, {}, 2);
    expect(s.find('invoice-document-email-failed').exists()).toBe(false);
  });

  it('each email that kept its PDF downloads it from its line, and one that left without it says why there', async () => {
    const s = await opened([{ ...SENT, id: 'e3', copied: false, copy_error: 'A copy of the PDF was not kept.' }, SENT]);
    const lines = s.wrapper.findAll('[data-testid="invoice-document-emailed"]');
    expect(lines[0].find('[data-testid="invoice-document-emailed-action"]').exists()).toBe(false);
    expect(lines[0].get('[data-testid="invoice-document-emailed-note"]').text()).toBe('A copy of the PDF was not kept.');
    const button = lines[1].get('[data-testid="invoice-document-emailed-action"]');
    expect(iconOnly(button)).toEqual(iconOnlyNamed('Download the sent PDF'));
    const asked: URL[] = [];
    s.net.onApi(({ url }) => {
      asked.push(new URL(url, 'http://localhost'));
      return Response.json(COPY);
    });
    const saved = browserDownloads();
    await click(button.element);
    await flush();
    await flush();
    expect(asked.map((url) => [url.pathname, Object.fromEntries(url.searchParams)])).toEqual([['/api/invoice/emails/copy', { invoice_id: 'i1', email_id: 'e1' }]]);
    expect(saved.map((file) => file.name)).toEqual(['FACT-2026-000001.pdf']);
  });

  it('leaves the other buttons where they were', async () => {
    const s = await opened();
    for (const other of ['print', 'pdf']) expect(s.find(`invoice-document-${other}`).exists()).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await opened([FAILED, SENT], { locale: 'es' });
    expect(accessibleName(s.find('invoice-document-email').element)).toBe('Enviar por correo');
    expect(s.said()[0]).toBe('No enviada a ana@example.com');
    expect(s.said()[1]).toMatch(/^Enviada a ana@example\.com el /);
    expect(s.find('invoice-document-email-failed').text()).toContain('La factura no se ha enviado por correo');
  });
});
