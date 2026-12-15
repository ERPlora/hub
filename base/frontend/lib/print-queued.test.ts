// What a screen says once Printing's queue took its paper: the printer it went to, or that it waits in that printer's
// queue because no device is printing it now. The till, an invoice, a product's label and an online payment's receipt
// say it with the same words.
import { toastSuccess, toastWarning } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { queuedNotice, sayQueued } from './print-queued';

const t = (key: string, named?: Record<string, unknown>) => `${key}(${String(named?.printer)})`;

describe('queuedNotice', () => {
  it('a device prints that printer now: it names the printer, as done', () => {
    expect(queuedNotice({ printer: 'Office', waits_for_device: false }, t)).toEqual({
      tone: 'success',
      text: 'base.print.queued(Office)',
    });
  });

  it('no device prints that printer now: it warns that the paper waits in its queue', () => {
    expect(queuedNotice({ printer: 'Office', waits_for_device: true }, t)).toEqual({
      tone: 'warning',
      text: 'base.print.waitsForDevice(Office)',
    });
  });
});

describe('queuedNotice of a job with no printer named (the first one of its function takes it)', () => {
  it('says it went to print, or that it waits in the queue', () => {
    expect(queuedNotice({ printer: null, waits_for_device: false }, t)).toEqual({ tone: 'success', text: 'base.print.queuedUnnamed(undefined)' });
    expect(queuedNotice({ printer: null, waits_for_device: true }, t)).toEqual({ tone: 'warning', text: 'base.print.waitsForDeviceUnnamed(undefined)' });
  });
});

describe('sayQueued', () => {
  it('says it in a toast of its tone', () => {
    sayQueued({ printer: 'Till', waits_for_device: false }, t);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('base.print.queued(Till)');
    expect(toastWarning).not.toHaveBeenCalled();
    sayQueued({ printer: 'Till', waits_for_device: true }, t);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith('base.print.waitsForDevice(Till)');
    expect(toastSuccess).toHaveBeenCalledOnce();
  });
});
