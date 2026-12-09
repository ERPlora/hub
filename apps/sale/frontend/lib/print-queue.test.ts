// Asking Printing's queue for a paper of Sales (PRINTING-F08, F09): queued, a toast names the printer; not queued, or the
// queue out of reach, the screen prints its own paper; Printing's refusal on a device that is not the main till
// (PRINTING-F26) goes up to the screen, which says it and prints nothing.
import { ApiError } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import type { PaperOut } from '../operations/sales';
import { queuedForPrinting } from './print-queue';

const said = (printer: string) => `Sent to ${printer}.`;
const paper = (queued: boolean): PaperOut => ({ queued, job_id: queued ? 'j1' : null, printer: queued ? 'Till' : null });

describe('queuedForPrinting', () => {
  it('queued: says where it went and the screen prints nothing', async () => {
    await expect(queuedForPrinting(() => Promise.resolve(paper(true)), said)).resolves.toBe(true);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Sent to Till.');
  });

  it('not queued, or the queue out of reach: the screen prints its own paper', async () => {
    await expect(queuedForPrinting(() => Promise.resolve(paper(false)), said)).resolves.toBe(false);
    await expect(queuedForPrinting(() => Promise.reject(new ApiError(503, 'unavailable', 'down')), said)).resolves.toBe(false);
    await expect(queuedForPrinting(() => Promise.reject(new ApiError(409, 'sale.no_printer', 'No printer.')), said)).resolves.toBe(false);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('Printing’s refusal on a device that is not the main till goes up as it came', async () => {
    const refused = new ApiError(409, 'printing.main_device_only', 'At the main till.');
    const send = vi.fn(() => Promise.reject(refused));
    await expect(queuedForPrinting(send, said)).rejects.toBe(refused);
  });
});
