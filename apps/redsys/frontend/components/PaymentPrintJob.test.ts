import { toastError, toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { printPaper } from '../../../../base/frontend/lib/print';
import { flush, mountRedsys } from '../__tests__/mount-redsys';
import PaymentPrintJob from './PaymentPrintJob.vue';
import PaymentReceipt from './PaymentReceipt.vue';

vi.mock('../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

const PRINT = '/api/redsys/payments/print_receipt';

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

  it('without a queue prints the receipt on the device and only then marks it printed there', async () => {
    const s = await setup([200, { queued: false, job_id: null, printer: null }]);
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
    const s = await setup([200, { queued: false, job_id: null, printer: null }]);
    await flush();
    s.wrapper.findComponent(PaymentReceipt).vm.$emit('ready', document.createElement('div'), {
      sale: { number: 'SALE-1', invoice_number: '' },
    });
    await flush();
    expect(toastError).toHaveBeenCalledWith('Could not print: blocked');
    expect(s.sent().filter((call) => (call.body as { on_device?: boolean } | undefined)?.on_device)).toEqual([]);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
  });

  it('a refused queue or a failed receipt says why and never prints', async () => {
    const refused = await setup([409, { error: { code: 'redsys.no_sale', message: 'This payment has no sale.' } }]);
    await flush();
    expect(toastError).toHaveBeenCalledWith('Could not print: This payment has no sale.');
    expect(printPaper).not.toHaveBeenCalled();
    expect(refused.wrapper.emitted('done')).toHaveLength(1);

    const failed = await setup([200, { queued: false, job_id: null, printer: null }]);
    await flush();
    failed.wrapper.findComponent(PaymentReceipt).vm.$emit('failed', 'not found');
    await flush();
    expect(toastError).toHaveBeenCalledWith('Could not print: not found');
    expect(printPaper).not.toHaveBeenCalled();
  });
});
