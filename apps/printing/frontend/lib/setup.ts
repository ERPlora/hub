// Setting up a network printer straight out of the box (PRINTING-F25). It leaves the factory at a fixed
// address that is rarely the shop's, so the scan cannot see it; the native app (ERPlora/app,
// `discovery::setup`) still finds it with its maker's protocol and switches it to take its address from
// the router. Its refusals are bare string keys. The set-up is only offered on a printer the search found:
// the search is the command that checks the device's local network permission.
import { draftOf, type FoundPrinter, type Invoke, isAdded, NOT_THE_LINKED_HUB, type PrinterDraft } from './discovery';

/** A brand whose printers the app can set up (`BrandInfo`). */
export interface SetupBrand {
  id: string;
  name: string;
}

/** A printer that answered the search (`PrinterToSetUp`), and whether the business has it at that address. */
export interface PrinterToSetUp {
  mac: string;
  ip: string;
  automatic: boolean;
  added: boolean;
}

export type SetupSearch = { kind: 'found'; printers: PrinterToSetUp[] } | { kind: 'denied' } | { kind: 'unlinked' } | { kind: 'failed' };

export type SetupOutcome = { kind: 'ready'; draft: PrinterDraft; added: boolean } | { kind: 'unreachable' } | { kind: 'unlinked' } | { kind: 'failed' };

/** The port an ESC/POS network printer listens on: the one a printer set up is reached at. */
const ESCPOS_PORT = 9100;

const isBrand = (value: unknown): value is SetupBrand =>
  typeof (value as SetupBrand | null)?.id === 'string' && typeof (value as SetupBrand).name === 'string';

const isAnswer = (value: unknown): value is Omit<PrinterToSetUp, 'added'> => {
  const printer = value as PrinterToSetUp | null;
  return typeof printer?.mac === 'string' && typeof printer.ip === 'string' && typeof printer.automatic === 'boolean';
};

/** The brands the app can set up; none in a browser, in an older app without the command or one not linked here. */
export async function setupBrands(invoke: Invoke | null): Promise<SetupBrand[]> {
  if (!invoke) return [];
  let answer: unknown;
  try {
    answer = await invoke('erplora_printer_setup_brands');
  } catch {
    return [];
  }
  return Array.isArray(answer) ? answer.filter(isBrand) : [];
}

/** The printers of `brand` that answer. `known`: the targets of the business's printers. */
export async function findPrintersToSetUp(invoke: Invoke, brand: string, known: readonly string[]): Promise<SetupSearch> {
  let answer: unknown;
  try {
    answer = await invoke('erplora_find_printers_to_set_up', { brand });
  } catch (refused) {
    if (refused === 'local_network_permission_denied') return { kind: 'denied' };
    return { kind: refused === NOT_THE_LINKED_HUB ? 'unlinked' : 'failed' };
  }
  if (!Array.isArray(answer)) return { kind: 'failed' };
  const printers = answer.filter(isAnswer).map(({ mac, ip, automatic }) => ({
    mac,
    ip,
    automatic,
    added: isAdded({ kind: 'network', address: ip, port: ESCPOS_PORT }, known),
  }));
  return { kind: 'found', printers };
}

/** Switches the printer of `brand` with `mac` to automatic and answers the draft of «New printer» at its new address. */
export async function setUpNetworkPrinter(invoke: Invoke, printer: { brand: string; mac: string }, known: readonly string[]): Promise<SetupOutcome> {
  let answer: unknown;
  try {
    answer = await invoke('erplora_set_up_network_printer', { brand: printer.brand, mac: printer.mac });
  } catch (refused) {
    if (refused === 'printer_unreachable') return { kind: 'unreachable' };
    return { kind: refused === NOT_THE_LINKED_HUB ? 'unlinked' : 'failed' };
  }
  const found = answer as FoundPrinter | null;
  const draft = typeof found?.id === 'string' ? draftOf(found) : null;
  if (draft?.kind !== 'network') return { kind: 'failed' };
  return { kind: 'ready', draft, added: isAdded(draft, known) };
}
