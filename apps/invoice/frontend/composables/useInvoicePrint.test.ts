// «Print» of an issued invoice (INVOICE-F18, PRINTING-F08): the business's system printer first, through the printing
// queue, and a toast names it, or warns that the page waits there when no device prints that printer now; when no
// printer takes it, or the queue is out of reach, the device prints the A4 the server sent — the page on the screen,
// never a paper of its own.
import { toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { flush, mountComposable } from '../__tests__/mount-invoice';
import { PrintRefused } from '../../../../base/frontend/lib/print-paper';
import { type InvoicePrint, useInvoicePrint } from './useInvoicePrint';

const NO_PRINTER = { error: { code: 'invoice.no_printer', message: 'No system printer takes this invoice.' } };

async function setup(duplicate = false, device = vi.fn(async () => {})) {
  let captured!: InvoicePrint;
  const m = await mountComposable(() => {
    captured = useInvoicePrint({ invoiceId: () => 'i1', duplicate: () => duplicate, device });
  });
  return { ...m, device, printing: () => captured };
}

describe('useInvoicePrint', () => {
  it('asks the printing queue first: queued, a toast names the printer and the device prints nothing', async () => {
    const s = await setup(true);
    s.answer(200, { job_id: 'j1', printer: 'Office', waits_for_device: false });

    await s.printing().print();

    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/invoice/invoices/print', query: {}, body: { invoice_id: 'i1', duplicate: true } }]);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Sent to Office.');
    expect(toastWarning).not.toHaveBeenCalled();
    expect(s.device).not.toHaveBeenCalled();
  });

  it('queued with no device printing that printer now: the toast warns that the page waits there, never «Sent to»', async () => {
    const s = await setup();
    s.answer(200, { job_id: 'j1', printer: 'Office', waits_for_device: true });

    await s.printing().print();

    expect(toastWarning).toHaveBeenCalledExactlyOnceWith(
      "In Office's queue, but no device is printing now: it comes out once the one next to that printer is on and set up in Printing › Devices.",
    );
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(s.device).not.toHaveBeenCalled();
  });

  it.each([
    [409, NO_PRINTER],
    [503, { error: { code: 'unavailable', message: 'down' } }],
  ])('no printer takes it, or the queue is out of reach (%i): the device prints the page', async (status, body) => {
    const s = await setup();
    s.answer(status, body);

    await s.printing().print();

    expect(s.sent()[0].body).toEqual({ invoice_id: 'i1', duplicate: false });
    expect(s.device).toHaveBeenCalledOnce();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a print the installed app refuses says why', async () => {
    const s = await setup(false, vi.fn(async () => Promise.reject(new PrintRefused('refused', 'print_document_refused'))));
    s.answer(409, NO_PRINTER);

    await s.printing().print();

    expect(toastError).toHaveBeenCalledExactlyOnceWith('Could not print the invoice: the document is empty or too large to print');
  });

  it('a second press while it prints waits for it', async () => {
    let done = (): void => {};
    const s = await setup(false, vi.fn(() => new Promise<void>((resolve) => (done = resolve))));
    s.answer(409, NO_PRINTER);

    const first = s.printing().print();
    await flush();
    expect(s.printing().sending.value).toBe(true);
    await s.printing().print();
    done();
    await first;

    expect(s.device).toHaveBeenCalledOnce();
    expect(s.printing().sending.value).toBe(false);
  });
});
