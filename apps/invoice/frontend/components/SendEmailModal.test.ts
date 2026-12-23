// «Send by email» of an invoice (INVOICE-F26) and of a quote (INVOICE-F34): from ERPlora's address, to one of the
// business's people, who forwards it (whoever sends it, by default); from an address of the business's own, to the
// customer's email, editable. One email per press.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { expectUnsavedFormAsksBeforeClosing, expectUntouchedWindowClosesAtOnce } from '../../../../base/frontend/__tests__/unsaved-form';
import { click, ionValue, mountInvoice, settle } from '../__tests__/mount-invoice';
import SendEmailModal from './SendEmailModal.vue';

const INVOICE = { id: 'i1', number: 'FACT-2026-000001' };
const QUOTE = { id: 'q1', number: 'PRE-2026-000001' };
const prop = (el: Element | null | undefined, name: string): unknown => (el as unknown as Record<string, unknown> | null)?.[name];
const QUEUED = { id: 'e1', to: 'eva@salon.example', status: 'queued', requested_at: '2026-11-24T11:00:00Z', sent_at: null, reason: '' };
/** Whom the reader may send it to from ERPlora's address: themselves first. */
const PEOPLE = [
  { name: 'Eva', email: 'eva@salon.example' },
  { name: 'Olga', email: 'olga@salon.example' },
];

interface Setup {
  proposed?: string;
  locale?: 'en' | 'es';
  quote?: boolean;
  senders?: string[];
  recipients?: { name: string; email: string }[] | null;
}

async function setup(options: Setup = {}) {
  const document = options.quote ? { document: QUOTE, kind: 'quote' } : { document: INVOICE };
  const props = {
    open: true,
    ...document,
    proposed: options.proposed ?? 'ana@example.com',
    senders: options.senders ?? [],
    recipients: options.recipients === undefined ? PEOPLE : options.recipients,
  };
  const m = await mountInvoice(SendEmailModal, { props, locale: options.locale ?? 'en' });
  const address = () => m.inDoc('invoice-email-to') as HTMLElement & { value?: string; errorText?: string; label?: string; helperText?: string };
  const submit = () => m.inDoc('invoice-email-submit') as (HTMLElement & { disabled?: boolean }) | null;
  const type = async (value: string) => {
    address().dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(address(), value, 'ionInput');
  };
  return { ...m, address, submit, type };
}

describe('SendEmailModal', () => {
  it('from ERPlora’s address it goes to a person of the business, whoever sends it first, and nothing is typed', async () => {
    const s = await setup();
    expect(s.inDoc('invoice-email')?.getAttribute('aria-label')).toBe('Send by email');
    expect([s.address().tagName, s.address().value, s.address().label]).toEqual(['ION-SELECT', 'eva@salon.example', 'Send to']);
    const offered = [...s.address().querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim());
    expect(offered).toEqual(['Eva · eva@salon.example', 'Olga · olga@salon.example']);
    expect(s.submit()?.textContent?.trim()).toBe('Send');
    expect(s.submit()?.disabled).toBe(false);
  });

  it('says which invoice goes and that the person chosen forwards it', async () => {
    const s = await setup();
    expect(s.address().helperText).toBe(
      'Invoice FACT-2026-000001 goes attached as a PDF to the person of the business you choose, who forwards it to the customer.',
    );
  });

  it('with nobody of the business to send it to it cannot be sent', async () => {
    const s = await setup({ recipients: [] });
    expect(await markedOnPress(s.submit())).toEqual(['to']);
  });

  it('sends it to the person chosen, says so and closes', async () => {
    const s = await setup();
    await ionValue(s.address(), 'olga@salon.example');
    s.answer(200, { ...QUEUED, to: 'olga@salon.example' });
    await click(s.submit());
    const [request] = s.sent();
    expect(request).toMatchObject({ method: 'POST', path: '/api/invoice/emails/send' });
    expect(request.body).toEqual({ invoice_id: 'i1', to: 'olga@salon.example', attempt_key: expect.stringMatching(/^invoice-email-[\w-]{36}$/) });
    expect(toastSuccess).toHaveBeenCalledWith('Sending the invoice to olga@salon.example…');
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a retry of the same email goes with its key; another email, with its own', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'database_unavailable', message: 'Try again' } });
    await click(s.submit());
    s.answer(200, QUEUED);
    await click(s.submit());
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    s.answer(200, QUEUED);
    await click(s.submit());
    const [first, retry, another] = s.sent().map((request) => (request.body as { attempt_key: string }).attempt_key);
    expect(retry).toBe(first);
    expect(another).not.toBe(first);
  });

  it('a refused address is said under its field and the window stays', async () => {
    const s = await setup();
    const refused = 'From ERPlora’s address the email only goes to someone of the business, who forwards it.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { to: refused } } });
    await click(s.submit());
    expect(s.address().errorText).toBe(refused);
    expect(s.address().classList.contains('ion-invalid')).toBe(true);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('a refusal of the whole email is read inside the window', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'invoice.email_demo', message: 'A demo does not send emails.' } });
    await click(s.submit());
    expect(s.inDoc('invoice-email-error')?.textContent).toContain('A demo does not send emails.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('a failure nobody worded says the screen’s own sentence', async () => {
    const s = await setup();
    s.answer(500, { error: { code: 'internal_error', message: 'boom' } });
    await click(s.submit());
    expect(s.inDoc('invoice-email-error')?.textContent).toContain('The invoice could not be sent');
  });

  it('opened again it goes to whoever sends it again', async () => {
    const s = await setup();
    await ionValue(s.address(), 'olga@salon.example');
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.address().value).toBe('eva@salon.example');
  });

  it('takes the people when they come after opening, never over the one chosen', async () => {
    const s = await setup({ recipients: null });
    await s.wrapper.setProps({ recipients: PEOPLE });
    await settle();
    expect(s.address().value).toBe('eva@salon.example');
    await ionValue(s.address(), 'olga@salon.example');
    await s.wrapper.setProps({ recipients: [...PEOPLE] });
    await settle();
    expect(s.address().value).toBe('olga@salon.example');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.inDoc('invoice-email')?.getAttribute('aria-label')).toBe('Enviar por correo');
    expect(s.address().label).toBe('Enviar a');
    expect(s.address().helperText).toBe(
      'La factura FACT-2026-000001 va adjunta en PDF a la persona del negocio que elijas, que se la reenvía al cliente.',
    );
    expect(s.submit()?.textContent?.trim()).toBe('Enviar');
  });
});

describe('SendEmailModal of a quote', () => {
  it('says the quote goes attached, sends it by its id, says so and closes', async () => {
    const s = await setup({ quote: true });
    expect(s.address().helperText).toBe(
      'Quote PRE-2026-000001 goes attached as a PDF to the person of the business you choose, who forwards it to the customer.',
    );
    s.answer(200, QUEUED);
    await click(s.submit());
    const [request] = s.sent();
    expect(request).toMatchObject({ method: 'POST', path: '/api/invoice/quote_emails/send' });
    expect(request.body).toEqual({ quote_id: 'q1', to: 'eva@salon.example', attempt_key: expect.stringMatching(/^invoice-email-[\w-]{36}$/) });
    expect(toastSuccess).toHaveBeenCalledWith('Sending the quote to eva@salon.example…');
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a failure nobody worded says the quote’s sentence', async () => {
    const s = await setup({ quote: true });
    s.answer(500, { error: { code: 'internal_error', message: 'boom' } });
    await click(s.submit());
    expect(s.inDoc('invoice-email-error')?.textContent).toContain('The quote could not be sent');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ quote: true, locale: 'es' });
    expect(s.address().helperText).toBe(
      'El presupuesto PRE-2026-000001 va adjunto en PDF a la persona del negocio que elijas, que se lo reenvía al cliente.',
    );
  });
});

describe('SendEmailModal from an address of the business’s own', () => {
  const from = (s: Awaited<ReturnType<typeof setup>>) => s.inDoc('invoice-email-from');
  const options = (s: Awaited<ReturnType<typeof setup>>) => [...(from(s)?.querySelectorAll('ion-select-option') ?? [])];

  it('without any to offer, it sends as ERPlora and asks nothing', async () => {
    const s = await setup();
    expect(from(s)).toBeNull();
  });

  it('offers the addresses it may leave from, ERPlora’s first as until now', async () => {
    const s = await setup({ senders: ['citas@salon.example', 'info@salon.example'] });
    expect([prop(from(s), 'label'), prop(from(s), 'value'), prop(from(s), 'fill'), from(s)?.getAttribute('mode')]).toEqual(['Send from', '', 'outline', 'md']);
    expect(options(s).map((option) => [prop(option, 'value'), option.textContent?.trim()])).toEqual([
      ['', 'ERPlora, on the business’s behalf'],
      ['citas@salon.example', 'citas@salon.example'],
      ['info@salon.example', 'info@salon.example'],
    ]);
  });

  it('from the address chosen it goes to the customer’s email, editable, and says where the replies arrive', async () => {
    const s = await setup({ senders: ['citas@salon.example'] });
    await ionValue(from(s), 'citas@salon.example');
    expect([s.address().tagName, s.address().value, s.address().label]).toEqual(['ION-INPUT', 'ana@example.com', 'Customer’s email']);
    expect(s.address().helperText).toBe('Invoice FACT-2026-000001 goes attached as a PDF. Replies reach citas@salon.example.');
    s.answer(200, QUEUED);
    await click(s.submit());
    const [request] = s.sent();
    expect(request.body).toEqual({ invoice_id: 'i1', to: 'ana@example.com', send_from: 'citas@salon.example', attempt_key: expect.stringMatching(/^invoice-email-/) });
  });

  it('from the address chosen it goes to the address written', async () => {
    const s = await setup({ senders: ['citas@salon.example'], proposed: '' });
    await ionValue(from(s), 'citas@salon.example');
    expect(await markedOnPress(s.submit())).toEqual(['to']);
    await s.type('   ');
    expect(await markedOnPress(s.submit())).toEqual(['to']);
    await s.type(' facturas@cliente.example ');
    s.answer(200, QUEUED);
    await click(s.submit());
    expect(s.sent()[0].body).toMatchObject({ to: 'facturas@cliente.example', send_from: 'citas@salon.example' });
  });

  it('an address it may no longer leave from is said under its field', async () => {
    const s = await setup({ senders: ['citas@salon.example'] });
    await ionValue(from(s), 'citas@salon.example');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { send_from: 'You cannot send from that address.' } } });
    await click(s.submit());
    expect(prop(from(s), 'errorText')).toBe('You cannot send from that address.');
    expect(from(s)?.classList.contains('ion-invalid')).toBe(true);
  });

  it('another address chosen alone asks «Discard changes?» before closing; as opened, it closes without asking', async () => {
    const s = await setup({ senders: ['citas@salon.example'] });
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('invoice-email'),
      change: () => ionValue(from(s), 'citas@salon.example'),
      restore: () => ionValue(from(s), ''),
    });
    await expectUntouchedWindowClosesAtOnce(s, 'invoice-email');
  });

  it('opened again it leaves as ERPlora again, to a person of the business', async () => {
    const s = await setup({ senders: ['citas@salon.example'] });
    await ionValue(from(s), 'citas@salon.example');
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    expect([prop(from(s), 'value'), s.address().tagName]).toEqual(['', 'ION-SELECT']);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ quote: true, locale: 'es', senders: ['citas@salon.example'] });
    expect(prop(from(s), 'label')).toBe('Enviar desde');
    expect(options(s)[0]?.textContent?.trim()).toBe('ERPlora, en nombre del negocio');
    await ionValue(from(s), 'citas@salon.example');
    expect(s.address().helperText).toBe('El presupuesto PRE-2026-000001 va adjunto en PDF. Las respuestas llegan a citas@salon.example.');
  });
});
