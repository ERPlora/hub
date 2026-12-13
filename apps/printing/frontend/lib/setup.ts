// Setting up a network printer straight out of the box (PRINTING-F25, F27). One plugged into the router leaves
// the factory at a fixed address that is rarely the shop's, so the scan cannot see it; the native app
// (ERPlora/app, `discovery::setup`) still finds it with its maker's protocol and switches it to take its address
// from the router. That set-up is only offered on a printer the search found: the search is the command that
// checks the device's local network permission. A WiFi printer is not on the shop's network at all until the
// app gives it the shop's WiFi; the app then finds it there and answers it as the other set-up does. Its
// refusals are bare string keys.
import { draftOf, type FoundPrinter, type Invoke, isAdded, NOT_THE_LINKED_HUB, type PrinterDraft } from './discovery';

/** A brand whose printers the app can set up (`BrandInfo`); each flag comes only when it is true. */
export interface SetupBrand {
  id: string;
  name: string;
  /** Its printers come out of the box on a WiFi of their own, which the app gives the business's. */
  wifi?: boolean;
  /** The app needs the printer's own password, from its label or the sheet it prints, to reach it. */
  needs_printer_password?: boolean;
}

/** A printer that answered the search (`PrinterToSetUp`), and whether the business has it at that address. */
export interface PrinterToSetUp {
  mac: string;
  ip: string;
  automatic: boolean;
  added: boolean;
}

export type SetupSearch = { kind: 'found'; printers: PrinterToSetUp[] } | { kind: 'denied' } | { kind: 'unlinked' } | { kind: 'failed' };

type Refusal = 'unreachable' | 'networkUnavailable' | 'notSupported' | 'denied' | 'unlinked' | 'failed';

export type SetupOutcome = { kind: 'ready'; draft: PrinterDraft; added: boolean } | { kind: Refusal };

/** Where a WiFi printer's set-up is (`SetupStep`), told on its channel. */
export type WifiStep = 'connecting' | 'searching';

/** Where the printer is before it has the business's WiFi: the network it gives out, its key and its address. */
export interface PrinterDetails {
  ssid: string;
  password: string;
  address: string;
}

/** The business's WiFi for the printer of `brand`; `onStep` hears where the set-up is. `printer`: what the person
 *  changed of the printer's own details, which replace the app's factory ones. */
export interface WifiSetUp {
  brand: string;
  ssid: string;
  password: string;
  onStep: (step: WifiStep) => void;
  printer?: Partial<PrinterDetails>;
}

/** The details of each brand's printer as it comes out of the factory, which the app knows by itself; a brand not
 *  here starts blank, which leaves the app to find them. */
const FACTORY_DETAILS: Readonly<Record<string, Readonly<PrinterDetails>>> = {
  iggual_wifi: { ssid: 'Printer', password: '', address: '10.10.100.254' },
};
const NO_DETAILS: Readonly<PrinterDetails> = { ssid: '', password: '', address: '' };

/** The port an ESC/POS network printer listens on: the one a printer set up is reached at. */
const ESCPOS_PORT = 9100;

/** The WiFi brands an app older than the `wifi` flag sends without it. */
const WIFI_BRANDS = new Set(['iggual_wifi']);
const WIFI_STEPS = new Set<unknown>(['connecting', 'searching'] satisfies WifiStep[]);

const REFUSALS = new Map<unknown, Refusal>([
  ['printer_unreachable', 'unreachable'],
  ['printer_network_unavailable', 'networkUnavailable'],
  ['printer_not_supported', 'notSupported'],
  ['local_network_permission_denied', 'denied'],
  [NOT_THE_LINKED_HUB, 'unlinked'],
]);

type StepChannel = { onmessage: (message: unknown) => void };
type TauriChannel = { __TAURI__?: { core?: { Channel?: new () => StepChannel } } };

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

/** How a set-up went, from the app's answer: the draft of «New printer» at the printer's new address, or why not. */
async function outcomeOf(answering: Promise<unknown>, known: readonly string[]): Promise<SetupOutcome> {
  let answer: unknown;
  try {
    answer = await answering;
  } catch (refused) {
    return { kind: REFUSALS.get(refused) ?? 'failed' };
  }
  const found = answer as FoundPrinter | null;
  const draft = typeof found?.id === 'string' ? draftOf(found) : null;
  if (draft?.kind !== 'network') return { kind: 'failed' };
  return { kind: 'ready', draft, added: isAdded(draft, known) };
}

/** Switches the printer of `brand` with `mac` to automatic and answers the draft of «New printer» at its new address. */
export function setUpNetworkPrinter(invoke: Invoke, printer: { brand: string; mac: string }, known: readonly string[]): Promise<SetupOutcome> {
  return outcomeOf(invoke('erplora_set_up_network_printer', { brand: printer.brand, mac: printer.mac }), known);
}

/** Whether the printers of `brand` are given the business's WiFi instead of being searched for. */
export function takesWifi(brand: SetupBrand | undefined): boolean {
  return brand?.wifi === true || WIFI_BRANDS.has(brand?.id ?? '');
}

/** Whether the app needs the printer's own password to set up the printers of `brand`. */
export function needsPrinterPassword(brand: SetupBrand | undefined): boolean {
  return brand?.needs_printer_password === true;
}

/** The details `brand`'s printer comes out of the factory with, as far as the window knows them. */
export function factoryDetails(brand: string): PrinterDetails {
  return { ...(FACTORY_DETAILS[brand] ?? NO_DETAILS) };
}

/** The key of `brand`'s own words for the text of `key` (`printing.setUp.wifi.brands.<brand>.<last part>`) when the
 *  catalogue has them (`has`), else `key`, the words for every brand. */
export function brandKey(key: string, brand: string, has: (key: string) => boolean): string {
  const own = `printing.setUp.wifi.brands.${brand}.${key.slice(key.lastIndexOf('.') + 1)}`;
  return has(own) ? own : key;
}

/** The name of the WiFi the device is on, or empty when it does not say. */
export async function currentWifi(invoke: Invoke): Promise<string> {
  try {
    const answer = (await invoke('erplora_current_wifi')) as { ssid?: unknown } | null;
    return typeof answer?.ssid === 'string' ? answer.ssid : '';
  } catch {
    return '';
  }
}

/** What the person changed of the factory details: a field left as it came, or emptied, lets the app find it itself
 *  (it matches the network by the start of its name and reads the printer's address from that network). */
export function changedDetails(details: PrinterDetails, factory: PrinterDetails): Partial<PrinterDetails> {
  const fields = Object.keys(NO_DETAILS) as (keyof PrinterDetails)[];
  return Object.fromEntries(fields.filter((field) => details[field] && details[field] !== factory[field]).map((field) => [field, details[field]]));
}

/** Gives the printer the business's WiFi and answers the draft of «New printer» where it shows up on it. */
export function setUpWifiPrinter(invoke: Invoke, wifi: WifiSetUp, known: readonly string[]): Promise<SetupOutcome> {
  const Channel = (window as TauriChannel).__TAURI__?.core?.Channel;
  if (typeof Channel !== 'function') return Promise.resolve({ kind: 'failed' });
  const onStep = new Channel();
  onStep.onmessage = (step) => {
    if (WIFI_STEPS.has(step)) wifi.onStep(step as WifiStep);
  };
  const printer = wifi.printer && Object.keys(wifi.printer).length > 0 ? { printer: wifi.printer } : {};
  return outcomeOf(invoke('erplora_set_up_wifi_printer', { brand: wifi.brand, ssid: wifi.ssid, password: wifi.password, onStep, ...printer }), known);
}
