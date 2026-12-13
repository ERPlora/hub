// Asking Printing's queue for a paper of Sales (PRINTING-F07, F08, F09): queued, a toast names the printer, and warns
// when no device is printing that printer's queue now; not queued, or the queue out of reach, the screen prints its own
// paper; Printing's refusal on a device that is not the main till (PRINTING-F26) goes up to the screen, which says it and
// prints nothing.
import { ApiError } from '@erplora/ui/sdk';
import { toastSuccess, toastWarning } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import type { PaperOut } from '../operations/sales';
import { queuedForPrinting, sayQueued } from './print-queue';

const t = (key: string, named?: Record<string, unknown>) => `${key}(${String(named?.printer)})`;
const paper = (queued: boolean, waits = false): PaperOut => ({
  queued,
  job_id: queued ? 'j1' : null,
  printer: queued ? 'Till' : null,
  waits_for_device: waits,
});

describe('queuedForPrinting', () => {
  it('queued: says where it went and the screen prints nothing', async () => {
    await expect(queuedForPrinting(() => Promise.resolve(paper(true)), t)).resolves.toBe(true);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('sale.document.queued(Till)');
    expect(toastWarning).not.toHaveBeenCalled();
  });

  it('queued with no device printing that printer now: says it waits there, and the screen prints nothing', async () => {
    await expect(queuedForPrinting(() => Promise.resolve(paper(true, true)), t)).resolves.toBe(true);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith('sale.document.waitsForDevice(Till)');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('not queued, or the queue out of reach: the screen prints its own paper', async () => {
    await expect(queuedForPrinting(() => Promise.resolve(paper(false)), t)).resolves.toBe(false);
    await expect(queuedForPrinting(() => Promise.reject(new ApiError(503, 'unavailable', 'down')), t)).resolves.toBe(false);
    await expect(queuedForPrinting(() => Promise.reject(new ApiError(409, 'sale.no_printer', 'No printer.')), t)).resolves.toBe(false);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastWarning).not.toHaveBeenCalled();
  });

  it('Printing’s refusal on a device that is not the main till goes up as it came', async () => {
    const refused = new ApiError(409, 'printing.main_device_only', 'At the main till.');
    const send = vi.fn(() => Promise.reject(refused));
    await expect(queuedForPrinting(send, t)).rejects.toBe(refused);
  });
});

describe('sayQueued', () => {
  it('the charge’s receipt: the printer it went to, or that no device prints its queue now', () => {
    sayQueued(paper(true), t);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('sale.document.queued(Till)');
    sayQueued(paper(true, true), t);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith('sale.document.waitsForDevice(Till)');
  });
});
