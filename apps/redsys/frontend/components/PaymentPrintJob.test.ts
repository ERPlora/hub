import { toastError, toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { printPaper } from '../../../../base/frontend/lib/print';
import { flush, mountRedsys } from '../__tests__/mount-redsys';
import PaymentPrintJob from './PaymentPrintJob.vue';
import PaymentReceipt from './PaymentReceipt.vue';

vi.mock('../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

const PRINT = '/api/redsys/payments/print_receipt';
const NO_PRINTER: [number, unknown] = [409, { error: { code: 'sale.no_printer', message: 'No receipt printer takes it.' } }];

async function setup(answer: [number, unknown]) {
  const m = await mountRedsys(PaymentPrintJob, {
    props: { paymentId: 'p1' },
    answers: { [PRINT]: answer },
  });
  await flush();
  return m;
}

beforeEach(() => {
  vi.mocked(printPaper).mockReset();
  vi.mocked(printPaper).mockResolvedValue(undefined);
  vi.mocked(toastError).mockClear();
  vi.mocked(toastSuccess).mockClear();
});

describe('PaymentPrintJob', () => {
  it('asks the queue once and, when a printer takes it, ends without painting the paper', async () => {
    const s = await setup([200, { queued: true, job_id: 'j1', printer: 'Till' }]);
    await flush();
    expect(s.sent().map((call) => [call.method, call.path, call.body])).toEqual([
      ['POST', PRINT, { id: 'p1' }],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    expect(s.wrapper.findComponent(PaymentReceipt).exists()).toBe(false);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it('without a receipt printer prints the receipt on the device and only then marks it printed there', async () => {
    const s = await setup(NO_PRINTER);
    await flush();
    const receipt = s.wrapper.findComponent(PaymentReceipt);
    expect(receipt.exists()).toBe(true);
    const paper = document.createElement('div');
    receipt.vm.$emit('ready', paper, { sale: { number: 'SALE-1', invoice_number: '' } });
    await flush();
    expect(printPaper).toHaveBeenCalledWith(paper, { title: 'SALE-1' });
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      [PRINT, { id: 'p1' }],
      [PRINT, { id: 'p1', on_device: true }],
    ]);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it('a print the device refuses says so and does not mark it printed', async () => {
    vi.mocked(printPaper).mockRejectedValueOnce(new Error('blocked'));
    const s = await setup(NO_PRINTER);
    await flush();
    s.wrapper.findComponent(PaymentReceipt).vm.$emit('ready', document.createElement('div'), {
      sale: { number: 'SALE-1', invoice_number: '' },
    });
    await flush();
    expect(toastError).toHaveBeenCalledWith('Could not print: blocked');
    expect(s.sent().filter((call) => (call.body as { on_device?: boolean } | undefined)?.on_device)).toEqual([]);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it.each([
    ['sale.document_pending', 'Its fiscal document is still pending: open the sale to issue it.'],
    ['redsys.no_sale', 'This payment has no sale, so it has no receipt.'],
  ])('a print refused for another reason (%s) says it and prints nothing on the device', async (code, message) => {
    const refused = await setup([409, { error: { code, message } }]);
    await flush();
    expect(toastError).toHaveBeenCalledWith(`Could not print: ${message}`);
    expect(refused.wrapper.findComponent(PaymentReceipt).exists()).toBe(false);
    expect(printPaper).not.toHaveBeenCalled();
    expect(refused.sent()).toHaveLength(1);
    expect(refused.wrapper.emitted('done')).toHaveLength(1);
  });

  it('a receipt that cannot be read says why and never prints', async () => {
    const failed = await setup(NO_PRINTER);
    await flush();
    failed.wrapper.findComponent(PaymentReceipt).vm.$emit('failed', 'not found');
    await flush();
    expect(toastError).toHaveBeenCalledWith('Could not print: not found');
    expect(printPaper).not.toHaveBeenCalled();
  });
});
