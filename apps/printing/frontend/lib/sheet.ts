// The photo of a WiFi printer's configuration sheet (PRINTING-F27), read by the assistant with the same reading as an
// expense's document (`printing.printer.read_sheet`): whether «Fill in from a photo» is offered, and what its answer
// does to the printer's fields.
import type { AssistantUsageOut } from '../../../../frontend/generated/operation-types/base';
import type { PrinterSheetOut } from '../../../../frontend/generated/operation-types/printing';
import type { PrinterDetails } from './setup';

export type SheetRead = { kind: 'filled'; details: PrinterDetails } | { kind: 'client' | 'nothing' | 'quota' | 'unavailable' };

/** Offered unless the plan has no assistant or this month's messages are used up (BASE-F104). `null`: not read yet;
 *  `'failed'`: they could not be read, and the reading itself says why if it cannot be done. */
export function photoOffered(usage: AssistantUsageOut | null | 'failed'): boolean {
  if (usage === null) return false;
  if (usage === 'failed') return true;
  const noPlan = usage.limit <= 0 && !usage.demo;
  const spent = usage.limit > 0 && usage.used >= usage.limit;
  return !noPlan && !spent;
}

/** What the reading of the sheet does: it fills the fields (a field the sheet does not say keeps its value; its key is
 *  always the sheet's, empty when the network has none), or says why it does not. */
export function sheetRead(sheet: PrinterSheetOut, details: PrinterDetails): SheetRead {
  if (sheet.failure === 'quota' || sheet.failure === 'unavailable') return { kind: sheet.failure };
  if (sheet.failure) return { kind: 'nothing' };
  if (sheet.mode === 'sta') return { kind: 'client' };
  return { kind: 'filled', details: { ssid: sheet.ssid || details.ssid, password: sheet.password, address: sheet.address || details.address } };
}
