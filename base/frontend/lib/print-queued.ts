// A paper Printing's queue took: the screen names its printer, or warns that the paper waits in that printer's queue
// because no device is printing it now (Printing's `waits_for_device`). Every app that sends a paper to the queue says
// it with these words, so «Sent to» never claims a paper that nobody is going to print.
import { toastSuccess, toastWarning } from '@erplora/ui/shell';

/** Printing's answer for a queued paper, as each app passes it on. */
export interface QueuedPaper {
  printer: string | null;
  waits_for_device: boolean;
}

export interface QueuedNotice {
  tone: 'success' | 'warning';
  text: string;
}

type Translate = (key: string, named?: Record<string, unknown>) => string;

/** A job with no printer named goes to the first printer of its function that a device prints. */
export function queuedNotice(sent: QueuedPaper, t: Translate): QueuedNotice {
  const printer = sent.printer;
  if (!printer) {
    return sent.waits_for_device
      ? { tone: 'warning', text: t('base.print.waitsForDeviceUnnamed') }
      : { tone: 'success', text: t('base.print.queuedUnnamed') };
  }
  return sent.waits_for_device
    ? { tone: 'warning', text: t('base.print.waitsForDevice', { printer }) }
    : { tone: 'success', text: t('base.print.queued', { printer }) };
}

/** The notice in a toast, for a screen that has no place of its own to say it. */
export function sayQueued(sent: QueuedPaper, t: Translate): void {
  const notice = queuedNotice(sent, t);
  (notice.tone === 'warning' ? toastWarning : toastSuccess)(notice.text);
}
