// Setting up a network printer straight out of the box (PRINTING-F25): the native app's three commands
// (ERPlora/app, `discovery::setup`). `erplora_printer_setup_brands` lists the brands it can set up — an app
// without the command is older and offers nothing. `erplora_find_printers_to_set_up` lists the printers of
// a brand that answer, even at their factory address; `erplora_set_up_network_printer` switches one to
// automatic and answers it as the scan does. A refusal is a bare string key, said to the person in words.
import { describe, expect, it, vi } from 'vitest';

import { findPrintersToSetUp, setupBrands, setUpNetworkPrinter } from './setup';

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
