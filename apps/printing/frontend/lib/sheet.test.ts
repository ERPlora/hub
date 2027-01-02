// The photo of a WiFi printer's configuration sheet (PRINTING-F27): «Fill in from a photo» is offered while the plan
// has the assistant and messages left this month (BASE-F104), and what the reading answers becomes the printer's
// fields for the person to check, or why they stay as they were.
import { describe, expect, it } from 'vitest';

import type { PrinterSheetOut } from '../../../../frontend/generated/operation-types/printing';
import { factoryDetails } from './setup';
import { photoOffered, sheetRead } from './sheet';

const FACTORY_DETAILS = factoryDetails('iggual_wifi');

const usage = (used: number, limit: number, demo = false) => ({ used, limit, resets_at: '2027-01-01T00:00:00Z', demo });
const sheet = (more: Partial<PrinterSheetOut> = {}): PrinterSheetOut => ({
  mode: 'ap',
  ssid: 'HF-A11',
  password: 'clave 2',
  address: '192.168.4.1',
  failure: '',
  ...more,
});

describe('photoOffered', () => {
  it('is offered while the plan has the assistant and messages are left this month', () => {
    expect(photoOffered(usage(3, 30))).toBe(true);
    expect(photoOffered(usage(0, 0, true))).toBe(true);
  });

  it('is not offered with a plan without the assistant or the month’s messages used up', () => {
    expect(photoOffered(usage(0, 0))).toBe(false);
    expect(photoOffered(usage(30, 30))).toBe(false);
  });

  it('waits for the answer, and is offered when the messages cannot be read: the reading says why if it fails', () => {
    expect(photoOffered(null)).toBe(false);
    expect(photoOffered('failed')).toBe(true);
  });
});

describe('sheetRead', () => {
  it('fills the fields with what the sheet says, keeping a field it does not say', () => {
    expect(sheetRead(sheet(), FACTORY_DETAILS)).toEqual({ kind: 'filled', details: { ssid: 'HF-A11', password: 'clave 2', address: '192.168.4.1' } });
    expect(sheetRead(sheet({ ssid: '', password: '' }), { ...FACTORY_DETAILS, password: 'typed' })).toEqual({
      kind: 'filled',
      details: { ssid: 'Printer', password: '', address: '192.168.4.1' },
    });
  });

  it('a printer in client mode, a photo with nothing of the printer and an assistant that did not read it each say so', () => {
    expect(sheetRead(sheet({ mode: 'sta', ssid: '', password: '', address: '' }), FACTORY_DETAILS)).toEqual({ kind: 'client' });
    for (const failure of ['unreadable', 'too_large'] as const) {
      expect(sheetRead(sheet({ failure }), FACTORY_DETAILS), failure).toEqual({ kind: 'nothing' });
    }
    expect(sheetRead(sheet({ failure: 'quota' }), FACTORY_DETAILS)).toEqual({ kind: 'quota' });
    expect(sheetRead(sheet({ failure: 'unavailable' }), FACTORY_DETAILS)).toEqual({ kind: 'unavailable' });
  });
});
