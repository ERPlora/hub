import { toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { printPaper } from '../../../../base/frontend/lib/print';
import ReceiptPaper from '../../../sale/frontend/components/document/ReceiptPaper.vue';
import { saleOut } from '../../../sale/frontend/components/document/__tests__/fixtures';
import { receiptClaimUrl } from '../../../sale/frontend/composables/useReceiptClaim';
import { type Answers, flush, mountRedsys } from '../__tests__/mount-redsys';
import { RECEIPT } from '../__tests__/payments';
import PaymentPrintJob from './PaymentPrintJob.vue';

vi.mock('../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

const PRINT = '/api/redsys/payments/print_receipt';
const RECEIPT_PATH = '/api/redsys/payments/receipt';
const NO_PRINTER = { error: { code: 'sale.no_printer', message: 'No receipt printer takes it.' } };

/** The queue refuses first (no receipt printer), and notes the device's print after. */
function noPrinterThenNoted(): () => Promise<Response> {
  let asked = 0;
  return async () => {
    asked += 1;
    return asked === 1 ? Response.json(NO_PRINTER, { status: 409 }) : Response.json({ queued: false, job_id: null, printer: null });
  };
}

async function setup(answers: Answers) {
  const m = await mountRedsys(PaymentPrintJob, { props: { paymentId: 'p1' }, answers });
  await vi.waitFor(() => expect(m.wrapper.emitted('done')).toHaveLength(1));
  await flush();
  return m;
}

const calls = (s: Awaited<ReturnType<typeof setup>>) => s.sent().map((call) => [call.method, call.path, call.query, call.body]);

beforeEach(() => {
  vi.mocked(printPaper).mockReset();
  vi.mocked(printPaper).mockResolvedValue(undefined);
  vi.mocked(toastError).mockClear();
  vi.mocked(toastSuccess).mockClear();
});

describe('PaymentPrintJob', () => {
  it('asks the queue once and, when a printer takes it, ends without reading the paper', async () => {
    const s = await setup({ [PRINT]: [200, { queued: true, job_id: 'j1', printer: 'Till', waits_for_device: false }] });
    expect(calls(s)).toEqual([['POST', PRINT, {}, { id: 'p1' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    expect(s.wrapper.findComponent(ReceiptPaper).exists()).toBe(false);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it('queued with no device printing the receipt printer now: warns that it waits in its queue, never «Sent to»', async () => {
    const s = await setup({ [PRINT]: [200, { queued: true, job_id: 'j1', printer: 'Till', waits_for_device: true }] });
    expect(calls(s)).toEqual([['POST', PRINT, {}, { id: 'p1' }]]);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith(
      "In Till's queue, but no device is printing now: it comes out once the one next to that printer is on and set up in Printing › Devices.",
    );
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(s.wrapper.findComponent(ReceiptPaper).exists()).toBe(false);
  });

  it('without a receipt printer reads the receipt once, prints it on the device and only then notes it there', async () => {
    let claimPrinted: string | null | undefined;
    vi.mocked(printPaper).mockImplementation(async (element) => {
      claimPrinted = element.querySelector('[data-testid=sale-receipt-claim] img')?.getAttribute('src');
    });
    const s = await setup({ [PRINT]: noPrinterThenNoted(), [RECEIPT_PATH]: [200, RECEIPT] });
    expect(calls(s)).toEqual([
      ['POST', PRINT, {}, { id: 'p1' }],
      ['GET', RECEIPT_PATH, { id: 'p1' }, undefined],
      ['POST', PRINT, {}, { id: 'p1', on_device: true }],
    ]);
    expect(s.params('redsys.payment.receipt')).toEqual([]);
    const paper = s.wrapper.findComponent(ReceiptPaper);
    const shown = ['sale', 'letterhead', 'settings', 'duplicate', 'record'] as const;
    expect(shown.map((prop) => paper.props(prop))).toEqual([
      RECEIPT.sale,
      RECEIPT.letterhead,
      RECEIPT.settings,
      false,
      RECEIPT.record,
    ]);
    expect(paper.find('[data-testid=sale-receipt-qr] img').attributes('src')).toBe(RECEIPT.record?.qr_svg);
    // As the sale's document: the QR to ask for the full invoice, already drawn when it goes to the device, with its
    // code under it, and the footer the business wrote.
    const code = '20261014-0007-K7Q2M9XD3FPA';
    expect(paper.props('claim')).toEqual({
      code,
      url: receiptClaimUrl(window.location, code),
      image: expect.stringMatching(/^data:image\/png;base64,/),
    });
    expect(claimPrinted).toBe(paper.props('claim')?.image);
    expect(paper.find('[data-testid=sale-receipt-claim-hint]').text()).toBe(code);
    expect(paper.find('[data-testid=sale-receipt-footer]').text()).toBe('Thank you for coming!');
    // The paper itself goes to the device, never the hidden box that keeps it out of sight: a copy of that box prints blank.
    expect(printPaper).toHaveBeenCalledWith(paper.element, { title: RECEIPT.sale.number });
    expect(paper.element.hasAttribute('hidden')).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it('a receipt without a VeriFactu record prints with no tax QR', async () => {
    const s = await setup({ [PRINT]: noPrinterThenNoted(), [RECEIPT_PATH]: [200, { ...RECEIPT, record: null }] });
    const paper = s.wrapper.findComponent(ReceiptPaper);
    expect(paper.props('record')).toBeNull();
    expect(paper.find('[data-testid=sale-receipt-qr]').exists()).toBe(false);
    expect(printPaper).toHaveBeenCalledTimes(1);
  });

  it('a sale with no code to ask for its full invoice prints with no second QR, and with no footer when none is written', async () => {
    const plain = { ...RECEIPT, sale: saleOut(), settings: { receipt_footer: '' } };
    const s = await setup({ [PRINT]: noPrinterThenNoted(), [RECEIPT_PATH]: [200, plain] });
    const paper = s.wrapper.findComponent(ReceiptPaper);
    expect(paper.props('claim')).toBeNull();
    expect(paper.find('[data-testid=sale-receipt-claim]').exists()).toBe(false);
    expect(paper.find('[data-testid=sale-receipt-footer]').exists()).toBe(false);
    expect(printPaper).toHaveBeenCalledTimes(1);
  });

  it('a print the device refuses says so and is not noted as printed', async () => {
    vi.mocked(printPaper).mockRejectedValueOnce(new Error('blocked'));
    const s = await setup({ [PRINT]: noPrinterThenNoted(), [RECEIPT_PATH]: [200, RECEIPT] });
    expect(toastError).toHaveBeenCalledWith('Could not print: blocked');
    expect(s.sent().filter((call) => (call.body as { on_device?: boolean } | undefined)?.on_device)).toEqual([]);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it.each([
    ['redsys.no_sale', 'This payment has no sale, so it has no receipt.'],
    ['sale.record_unreadable', 'Its VeriFactu record could not be read, and its paper never prints without its QR.'],
  ])('a receipt that cannot be read (%s) says why and prints nothing', async (code, message) => {
    const s = await setup({ [PRINT]: [409, NO_PRINTER], [RECEIPT_PATH]: [409, { error: { code, message } }] });
    expect(toastError).toHaveBeenCalledWith(`Could not print: ${message}`);
    expect(printPaper).not.toHaveBeenCalled();
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it.each([
    ['sale.document_pending', 'Its fiscal document is still pending: open the sale to issue it.'],
    ['redsys.no_sale', 'This payment has no sale, so it has no receipt.'],
  ])('a print refused for another reason (%s) says it and prints nothing on the device', async (code, message) => {
    const s = await setup({ [PRINT]: [409, { error: { code, message } }] });
    expect(toastError).toHaveBeenCalledWith(`Could not print: ${message}`);
    expect(printPaper).not.toHaveBeenCalled();
    expect(s.sent()).toHaveLength(1);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });
});
