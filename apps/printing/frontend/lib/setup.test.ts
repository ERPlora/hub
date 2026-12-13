// Setting up a network printer straight out of the box (PRINTING-F25, F27): the native app's commands
// (ERPlora/app, `discovery::setup`). `erplora_printer_setup_brands` lists the brands it can set up — an app
// without the command is older and offers nothing. `erplora_find_printers_to_set_up` lists the printers of
// a brand that answer, even at their factory address; `erplora_set_up_network_printer` switches one to
// automatic and answers it as the scan does. A WiFi printer is not searched for: `erplora_current_wifi` says
// the WiFi the device is on and `erplora_set_up_wifi_printer` gives it to the printer, telling each step on
// its channel, and answers it the same way. A refusal is a bare string key, said to the person in words.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  brandKey,
  changedDetails,
  currentWifi,
  factoryDetails,
  findPrintersToSetUp,
  needsPrinterPassword,
  setupBrands,
  setUpNetworkPrinter,
  setUpWifiPrinter,
  takesWifi,
  type WifiStep,
} from './setup';

const IGGUAL = { id: 'iggual', name: 'Iggual' };
const FACTORY = { mac: '00:52:2C:AA:32:C5', ip: '192.168.1.100', automatic: false };
const SET_UP = { id: 'network:192.168.100.174:9100', name: 'Iggual (192.168.100.174)', type: 'network', category: 'unknown', status: 'ready', paper_width: 80, mac: '00:52:2C:AA:32:C5' };

const answering = (answer: unknown) => vi.fn(async () => answer);
const refusing = (why: unknown) => vi.fn(async () => Promise.reject(why));

describe('setupBrands', () => {
  it('is the brands the app can set up', async () => {
    const invoke = answering([IGGUAL]);
    expect(await setupBrands(invoke)).toEqual([IGGUAL]);
    expect(invoke).toHaveBeenCalledWith('erplora_printer_setup_brands');
  });

  it('is nothing in a browser, in an app without the command or not linked to this business', async () => {
    expect(await setupBrands(null)).toEqual([]);
    expect(await setupBrands(refusing('Command erplora_printer_setup_brands not found'))).toEqual([]);
    expect(await setupBrands(refusing('not_the_linked_hub'))).toEqual([]);
  });

  it('keeps the flags the app sends with a brand', async () => {
    const EPSON = { id: 'epson_wifi', name: 'Epson WiFi', wifi: true, needs_printer_password: true };
    expect(await setupBrands(answering([{ id: 'xprinter', name: 'Xprinter' }, EPSON]))).toEqual([{ id: 'xprinter', name: 'Xprinter' }, EPSON]);
  });

  it('keeps only what reads as a brand', async () => {
    expect(await setupBrands(answering([IGGUAL, { id: 7 }, null, 'epson']))).toEqual([IGGUAL]);
    expect(await setupBrands(answering({ brands: [IGGUAL] }))).toEqual([]);
  });
});

describe('findPrintersToSetUp', () => {
  it('lists the printers of the brand that answered, and whether the business has each one at that address', async () => {
    const invoke = answering([FACTORY, { mac: '00:52:2C:00:00:01', ip: '192.168.100.20', automatic: true }]);
    expect(await findPrintersToSetUp(invoke, 'iggual', ['network:192.168.100.20:9100'])).toEqual({
      kind: 'found',
      printers: [
        { ...FACTORY, added: false },
        { mac: '00:52:2C:00:00:01', ip: '192.168.100.20', automatic: true, added: true },
      ],
    });
    expect(invoke).toHaveBeenCalledWith('erplora_find_printers_to_set_up', { brand: 'iggual' });
  });

  it('an empty answer is «none answered», never an error', async () => {
    expect(await findPrintersToSetUp(answering([]), 'iggual', [])).toEqual({ kind: 'found', printers: [] });
  });

  it('a denied permission, an app not linked and any other refusal each say their own thing', async () => {
    expect(await findPrintersToSetUp(refusing('local_network_permission_denied'), 'iggual', [])).toEqual({ kind: 'denied' });
    expect(await findPrintersToSetUp(refusing('not_the_linked_hub'), 'iggual', [])).toEqual({ kind: 'unlinked' });
    expect(await findPrintersToSetUp(refusing('io_error'), 'iggual', [])).toEqual({ kind: 'failed' });
    expect(await findPrintersToSetUp(answering({ printers: [] }), 'iggual', [])).toEqual({ kind: 'failed' });
  });
});

describe('setUpNetworkPrinter', () => {
  it('answers the draft of «New printer» at its new address', async () => {
    const invoke = answering(SET_UP);
    expect(await setUpNetworkPrinter(invoke, { brand: 'iggual', mac: FACTORY.mac }, [])).toEqual({
      kind: 'ready',
      added: false,
      draft: { name: 'Iggual (192.168.100.174)', kind: 'network', address: '192.168.100.174', port: 9100, paper_width: 80 },
    });
    expect(invoke).toHaveBeenCalledWith('erplora_set_up_network_printer', { brand: 'iggual', mac: FACTORY.mac });
  });

  it('says when the business already has the printer at its new address', async () => {
    const outcome = await setUpNetworkPrinter(answering(SET_UP), { brand: 'iggual', mac: FACTORY.mac }, ['NETWORK:192.168.100.174:9100']);
    expect(outcome).toMatchObject({ kind: 'ready', added: true });
  });

  it('a printer that did not come back, an app not linked and any other refusal each say their own thing', async () => {
    expect(await setUpNetworkPrinter(refusing('printer_unreachable'), { brand: 'iggual', mac: FACTORY.mac }, [])).toEqual({ kind: 'unreachable' });
    expect(await setUpNetworkPrinter(refusing('not_the_linked_hub'), { brand: 'iggual', mac: FACTORY.mac }, [])).toEqual({ kind: 'unlinked' });
    expect(await setUpNetworkPrinter(refusing('io_error'), { brand: 'iggual', mac: FACTORY.mac }, [])).toEqual({ kind: 'failed' });
    expect(await setUpNetworkPrinter(answering({ id: 'usb' }), { brand: 'iggual', mac: FACTORY.mac }, [])).toEqual({ kind: 'failed' });
  });
});

describe('takesWifi', () => {
  it('is a brand the app says is set up on a WiFi of its own, not one plugged into the router', () => {
    expect(takesWifi({ id: 'epson_wifi', name: 'Epson WiFi', wifi: true })).toBe(true);
    expect(takesWifi({ id: 'iggual_wifi', name: 'Iggual WiFi', wifi: true })).toBe(true);
    expect(takesWifi({ id: 'xprinter', name: 'Xprinter' })).toBe(false);
    expect(takesWifi(undefined)).toBe(false);
  });

  it('keeps the Iggual WiFi a WiFi brand with an app older than the flag', () => {
    expect(takesWifi({ id: 'iggual_wifi', name: 'Iggual WiFi' })).toBe(true);
  });
});

describe('needsPrinterPassword', () => {
  it('is a brand the app says needs the printer’s own password', () => {
    expect(needsPrinterPassword({ id: 'epson_wifi', name: 'Epson WiFi', wifi: true, needs_printer_password: true })).toBe(true);
    expect(needsPrinterPassword({ id: 'iggual_wifi', name: 'Iggual WiFi', wifi: true })).toBe(false);
    expect(needsPrinterPassword(undefined)).toBe(false);
  });
});

describe('brandKey', () => {
  const has = (key: string) => key === 'printing.setUp.wifi.brands.epson_wifi.networkUnavailableHint';

  it('is the brand’s own words when the catalogue has them, else the words for every brand', () => {
    expect(brandKey('printing.setUp.wifi.networkUnavailableHint', 'epson_wifi', has)).toBe('printing.setUp.wifi.brands.epson_wifi.networkUnavailableHint');
    expect(brandKey('printing.setUp.wifi.networkUnavailableHint', 'iggual_wifi', has)).toBe('printing.setUp.wifi.networkUnavailableHint');
    expect(brandKey('printing.setUp.wifi.unreachableHint', 'epson_wifi', has)).toBe('printing.setUp.wifi.unreachableHint');
  });
});

describe('currentWifi', () => {
  it('is the WiFi the device is on', async () => {
    const invoke = answering({ ssid: 'Bar Pepe' });
    expect(await currentWifi(invoke)).toBe('Bar Pepe');
    expect(invoke).toHaveBeenCalledWith('erplora_current_wifi');
  });

  it('is empty when the device does not say it or the app cannot', async () => {
    expect(await currentWifi(answering({ ssid: null }))).toBe('');
    expect(await currentWifi(answering(null))).toBe('');
    expect(await currentWifi(refusing('Command erplora_current_wifi not found'))).toBe('');
  });
});

describe('setUpWifiPrinter', () => {
  type Win = { __TAURI__?: unknown };
  class FakeChannel {
    onmessage: (message: unknown) => void = () => {};
  }
  const WIFI = { id: 'network:192.168.100.175:9100', name: 'Iggual WiFi (192.168.100.175)', type: 'network', status: 'ready', paper_width: 80, mac: '98:D8:63:00:00:01' };
  const request = (onStep: (step: WifiStep) => void = () => {}) => ({ brand: 'iggual_wifi', ssid: 'Bar Pepe', password: 'clave 1', onStep });
  const telling = (messages: unknown[], answer: unknown) =>
    vi.fn(async (_command: string, args?: Record<string, unknown>) => {
      for (const message of messages) (args?.onStep as FakeChannel).onmessage(message);
      return answer;
    });

  beforeEach(() => ((window as Win).__TAURI__ = { core: { Channel: FakeChannel } }));
  afterEach(() => delete (window as Win).__TAURI__);

  it('gives the printer the business’s WiFi, tells each step and answers the draft of «New printer» at its address', async () => {
    const steps: WifiStep[] = [];
    const invoke = telling(['connecting', 'searching'], WIFI);
    expect(await setUpWifiPrinter(invoke, request((step) => steps.push(step)), [])).toEqual({
      kind: 'ready',
      added: false,
      draft: { name: 'Iggual WiFi (192.168.100.175)', kind: 'network', address: '192.168.100.175', port: 9100, paper_width: 80 },
    });
    expect(steps).toEqual(['connecting', 'searching']);
    expect(invoke).toHaveBeenCalledWith('erplora_set_up_wifi_printer', {
      brand: 'iggual_wifi',
      ssid: 'Bar Pepe',
      password: 'clave 1',
      onStep: expect.any(FakeChannel),
    });
  });

  it('tells only the steps the screen knows', async () => {
    const steps: WifiStep[] = [];
    await setUpWifiPrinter(telling(['connecting', 'rebooting', 7, 'searching'], WIFI), request((step) => steps.push(step)), []);
    expect(steps).toEqual(['connecting', 'searching']);
  });

  it('says when the business already has the printer at its new address', async () => {
    const outcome = await setUpWifiPrinter(answering(WIFI), request(), ['network:192.168.100.175:9100']);
    expect(outcome).toMatchObject({ kind: 'ready', added: true });
  });

  it('each refusal says its own thing', async () => {
    for (const [why, kind] of [
      ['printer_network_unavailable', 'networkUnavailable'],
      ['printer_unreachable', 'unreachable'],
      ['printer_settings_not_saved', 'failed'],
      ['printer_not_supported', 'notSupported'],
      ['invalid_payload', 'failed'],
      ['local_network_permission_denied', 'denied'],
      ['not_the_linked_hub', 'unlinked'],
      ['io_error', 'failed'],
      ['toString', 'failed'],
    ]) {
      expect(await setUpWifiPrinter(refusing(why), request(), []), why).toEqual({ kind });
    }
    expect(await setUpWifiPrinter(answering({ id: 'usb:queue' }), request(), [])).toEqual({ kind: 'failed' });
  });

  it('asks nothing of an app without the channel the steps come by', async () => {
    (window as Win).__TAURI__ = { core: {} };
    const invoke = answering(WIFI);
    expect(await setUpWifiPrinter(invoke, request(), [])).toEqual({ kind: 'failed' });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('passes the printer’s own details the person changed, and none when nothing changed', async () => {
    const invoke = vi.fn<(command: string, args?: Record<string, unknown>) => Promise<unknown>>(async () => WIFI);
    await setUpWifiPrinter(invoke, { ...request(), printer: { ssid: 'HF-A11', address: '10.10.100.254' } }, []);
    await setUpWifiPrinter(invoke, { ...request(), printer: {} }, []);
    const sent = invoke.mock.calls.map(([, args]) => args ?? {});
    expect(sent[0].printer).toEqual({ ssid: 'HF-A11', address: '10.10.100.254' });
    expect(sent[1]).not.toHaveProperty('printer');
  });
});

describe('changedDetails', () => {
  const IGGUAL_WIFI = factoryDetails('iggual_wifi');

  it('starts from the factory values of the printer’s own network that the window knows, and blank for the others', () => {
    expect(IGGUAL_WIFI).toEqual({ ssid: 'Printer', password: '', address: '10.10.100.254' });
    expect(factoryDetails('epson_wifi')).toEqual({ ssid: '', password: '', address: '' });
  });

  it('keeps only what the person changed, so the app still finds the rest by itself', () => {
    expect(changedDetails(IGGUAL_WIFI, IGGUAL_WIFI)).toEqual({});
    expect(changedDetails({ ssid: 'HF-A11', password: 'clave 2', address: '10.10.100.254' }, IGGUAL_WIFI)).toEqual({ ssid: 'HF-A11', password: 'clave 2' });
    expect(changedDetails({ ssid: 'Printer', password: '', address: '192.168.4.1' }, IGGUAL_WIFI)).toEqual({ address: '192.168.4.1' });
    expect(changedDetails({ ssid: '', password: '', address: '' }, IGGUAL_WIFI)).toEqual({});
    expect(changedDetails({ ssid: '', password: 'k3y-0n-l4bel', address: '' }, factoryDetails('epson_wifi'))).toEqual({ password: 'k3y-0n-l4bel' });
  });
});
