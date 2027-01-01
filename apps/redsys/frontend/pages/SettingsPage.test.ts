// Redsys → Settings (REDSYS-F01, F02): the merchant code, the terminal and the secret key of the bank's online terminal,
// the test or live environment and «Pay the check from the table», live. The key is never painted: saved, its field
// says «Saved» and is only typed to change it. «Save» sends the key first and then the rest, so the table payments go
// on in the same save as the first key. Whether «You are in test…» shows is what the server says of a test payment
// here, not the environment alone.
import { InlineFeedback } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import {
  BYE,
  click,
  errorFrame,
  flush,
  ionChecked,
  ionValue,
  itPaintsTheTabsItsSessionOpens,
  mountInShell,
  type MountOptions,
} from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/redsys';
import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import SettingsPage from './SettingsPage.vue';

const OP = 'redsys.settings.get';
const KEY_PATH = '/api/redsys/settings/key';
const SETTINGS_PATH = '/api/redsys/settings';

/** The factory's, on a Hub that is not production: only the test environment, and a test payment charges here. */
const FACTORY: SettingsOut = {
  merchant_code: '',
  terminal: '',
  key_saved: false,
  environment: 'test',
  live_allowed: false,
  test_payments_charge: true,
  table_payments: false,
  ready: false,
  key_storage_available: true,
};
const SAVED: SettingsOut = { ...FACTORY, merchant_code: '999008881', terminal: '001', key_saved: true, ready: true };
/** Production: the live environment can be chosen, and a test payment charges nothing. */
const PRODUCTION: SettingsOut = { ...SAVED, live_allowed: true, test_payments_charge: false };

/** The owner or the admin: the only ones who change the settings. */
const OWNER: SessionMe = withMenu('redsys', {
  user: { id: '1', label: 'Ana' },
  permissions: ['redsys.view_payment', 'redsys.change_payment', 'redsys.manage_settings'],
  menu: [],
  apps: [],
  language: 'en',
});

type Control = HTMLElement & {
  checked?: boolean;
  disabled?: boolean;
  value?: unknown;
  label?: string;
  placeholder?: string;
  type?: string;
  helperText?: string;
  errorText?: string;
};

async function setup(options: MountOptions = {}) {
  const m = await mountInShell(SettingsPage, options, { path: '/redsys/settings', session: OWNER, messages: { en, es } });
  const call = await m.live();
  const field = (name: string) => m.inDoc(`redsys-settings-${name}`) as Control | null;
  const show = (data: SettingsOut, rev = 1) => m.result(OP, data, {}, rev);
  return { ...m, call, field, show, save: () => field('save') };
}

/** Types `value` into the field `name`, as a person does. */
async function type(s: Awaited<ReturnType<typeof setup>>, name: string, value: string): Promise<void> {
  await ionValue(s.field(name), value, 'ionInput');
}

describe('SettingsPage', () => {
  itPaintsTheTabsItsSessionOpens(() => setup(), [
    ['payments', 'Online payments'],
    ['settings', 'Settings'],
  ]);

  it('says it is loading until the settings come', async () => {
    const s = await setup();
    expect(s.field('loading')?.textContent).toContain('Loading…');
    expect(s.field('save')).toBeNull();
    await s.show(FACTORY);
    expect(s.field('loading')).toBeNull();
  });

  it('paints the factory ones, each switch with what it does, and «Save» off', async () => {
    const s = await setup();
    await s.show(FACTORY);
    expect([s.field('merchant_code')?.label, s.field('merchant_code')?.value]).toEqual(['Merchant code (FUC)', '']);
    expect([s.field('terminal')?.label, s.field('terminal')?.value]).toEqual(['Terminal', '']);
    expect([s.field('key')?.label, s.field('key')?.value, s.field('key')?.placeholder]).toEqual(['Secret key', '', '']);
    expect(s.field('key')?.helperText).toBe(
      'The signing key from the Redsys portal. There, turn on the online notification by HTTP and synchronous.',
    );
    expect(s.field('environment')?.value).toBe('test');
    expect(s.field('table_payments')?.checked).toBe(false);
    expect(s.field('table_payments')?.textContent?.trim()).toBe('Pay the check from the table');
    expect(s.field('table_payments-hint')?.textContent).toBe("The customer sees their check on their table's page and pays it by card.");
    expect(s.save()?.disabled).toBe(true);
    expect(s.field('testing')).toBeNull();
  });

  it('never paints a saved key: its field is a password field that says «Saved» and is empty', async () => {
    const s = await setup();
    await s.show(SAVED);
    const key = s.field('key');
    expect([key?.type, key?.value, key?.placeholder]).toEqual(['password', '', 'Saved']);
  });

  it('saves the key first and then the rest, so the table payments go on with the first key; then it says «Saved»', async () => {
    const s = await setup();
    await s.show(FACTORY);
    s.answerBy({
      [KEY_PATH]: [200, { ...FACTORY, key_saved: true }],
      [SETTINGS_PATH]: [200, { ...SAVED, table_payments: true }],
    });
    await type(s, 'merchant_code', ' 999008881 ');
    await type(s, 'terminal', '001');
    await type(s, 'key', 'sq7HjrUOBfKmC576ILgskD5srU870gJ7');
    await ionChecked(s.field('table_payments'), true);
    expect(s.save()?.disabled).toBe(false);
    await click(s.save());
    expect(s.sent().map(({ method, path, body }) => [method, path, body])).toEqual([
      ['POST', KEY_PATH, { key: 'sq7HjrUOBfKmC576ILgskD5srU870gJ7' }],
      ['POST', SETTINGS_PATH, { merchant_code: '999008881', terminal: '001', table_payments: true }],
    ]);
    expect(s.field('saved')?.textContent).toContain('Settings saved.');
    expect([s.field('key')?.value, s.field('key')?.placeholder]).toEqual(['', 'Saved']);
    expect(s.field('table_payments')?.checked).toBe(true);
  });

  it('a new key alone goes alone, and the rest alone without a key', async () => {
    const s = await setup();
    await s.show(SAVED);
    s.answerBy({ [KEY_PATH]: [200, SAVED], [SETTINGS_PATH]: [200, { ...SAVED, terminal: '002' }] });
    await type(s, 'key', 'another-key');
    await click(s.save());
    await type(s, 'terminal', '002');
    await click(s.save());
    expect(s.sent().map(({ path, body }) => [path, body])).toEqual([
      [KEY_PATH, { key: 'another-key' }],
      [SETTINGS_PATH, { terminal: '002' }],
    ]);
  });

  it('a refusal of the key says why under the key, sends nothing else and keeps what was typed', async () => {
    const s = await setup();
    await s.show(FACTORY);
    const message = 'Enter the secret key.';
    s.answerBy({ [KEY_PATH]: [422, { error: { code: 'invalid_payload', message, fields: { key: message } } }] });
    await type(s, 'merchant_code', '999008881');
    await type(s, 'key', '   x');
    await click(s.save());
    expect(s.sent().map(({ path }) => path)).toEqual([KEY_PATH]);
    expect(s.field('key')?.errorText).toBe(message);
    expect(s.field('merchant_code')?.value).toBe('999008881');
    expect(s.field('saved')).toBeNull();
  });

  it('switching the table payments on without the details says the server’s reason above «Save»', async () => {
    const s = await setup();
    await s.show(FACTORY);
    const message = "Enter your terminal's details first.";
    s.answerBy({
      [SETTINGS_PATH]: [
        409,
        { error: { code: 'redsys.terminal_details_missing', message, fields: { table_payments: message } } },
      ],
    });
    await ionChecked(s.field('table_payments'), true);
    await click(s.save());
    expect(s.inDoc('redsys-settings')?.textContent).toContain(message);
    expect(s.field('saved')).toBeNull();
  });

  it('a server that cannot keep keys says so and does not take one', async () => {
    const s = await setup();
    await s.show({ ...FACTORY, key_storage_available: false });
    expect(s.field('key')?.disabled).toBe(true);
    expect(s.field('key-unavailable')?.textContent).toContain('The secret key cannot be saved right now.');
    await s.show({ ...FACTORY }, 2);
    expect(s.field('key')?.disabled).toBe(false);
    expect(s.field('key-unavailable')).toBeNull();
  });

  it('only production lets the live environment be chosen', async () => {
    const s = await setup();
    await s.show(SAVED);
    expect([s.field('environment-test')?.disabled, s.field('environment-live')?.disabled]).toEqual([false, true]);
    // Off, the live environment says why beside it (REDSYS-F01), for whoever cannot hover a title.
    expect(s.field('environment-live-why')?.textContent?.trim()).toBe('The live environment can only be chosen in the production Hub.');
    expect(s.field('environment')?.getAttribute('aria-describedby')).toBe(s.field('environment-live-why')?.id);
    await s.show(PRODUCTION, 2);
    expect(s.field('environment-live')?.disabled).toBe(false);
    expect([s.field('environment-live-why'), s.field('environment')?.getAttribute('aria-describedby')]).toEqual([null, null]);
    s.answer(200, { ...PRODUCTION, environment: 'live' });
    await ionValue(s.field('environment'), 'live');
    await click(s.save());
    expect(s.sent().at(-1)?.body).toEqual({ environment: 'live' });
  });

  it('says «You are in test…» only where a test payment charges nothing, with the table payments on in test', async () => {
    const s = await setup();
    const testing = 'You are in test: customers see the payment, but nothing is charged.';
    await s.show({ ...PRODUCTION, table_payments: true });
    const notice = s.wrapper.findAllComponents(InlineFeedback).find((c) => c.attributes('data-testid') === 'redsys-settings-testing');
    expect([notice?.props('tone'), notice?.text()]).toEqual(['warning', testing]);
    // Where a test payment charges the check (pre, development), the notice would not be true.
    await s.show({ ...SAVED, table_payments: true }, 2);
    expect(s.field('testing')).toBeNull();
    await s.show({ ...PRODUCTION, table_payments: false }, 3);
    expect(s.field('testing')).toBeNull();
    await s.show({ ...PRODUCTION, table_payments: true, environment: 'live' }, 4);
    expect(s.field('testing')).toBeNull();
  });

  it('follows a change saved by someone else in every field the person has not touched', async () => {
    const s = await setup();
    await s.show(SAVED);
    await type(s, 'terminal', '003');
    await s.show({ ...SAVED, merchant_code: '111111111', terminal: '002', table_payments: true }, 2);
    expect(s.field('merchant_code')?.value).toBe('111111111');
    expect(s.field('terminal')?.value).toBe('003');
    expect(s.field('table_payments')?.checked).toBe(true);
  });

  it('a read that fails says so with «Retry» and no form; «Retry» asks again', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.field('load-error')?.textContent).toContain('The settings could not be loaded.');
    expect(s.inDoc('redsys-settings')).toBeNull();
    const streams = s.net.streams.length;
    await click(s.field('retry'));
    await s.clock.advance(3000);
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('while the stream reconnects keeps what is painted under a «Reconnecting…» strip', async () => {
    const s = await setup();
    await s.show(SAVED);
    expect(s.field('reconnecting')).toBeNull();
    s.call.push(BYE);
    await flush();
    expect(s.field('reconnecting')?.textContent).toContain('Reconnecting…');
    expect(s.field('merchant_code')?.value).toBe('999008881');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show({ ...PRODUCTION, table_payments: true });
    expect([s.field('merchant_code')?.label, s.field('key')?.label, s.field('key')?.placeholder]).toEqual([
      'Código de comercio (FUC)',
      'Clave secreta',
      'Guardada',
    ]);
    const options = [...(s.field('environment')?.querySelectorAll('ion-label') ?? [])].map((label) => label.innerHTML.trim());
    expect(options).toEqual(['Pruebas', 'Real']);
    expect(s.field('table_payments')?.textContent?.trim()).toBe('Pagar la cuenta desde la mesa');
    expect(s.field('testing')?.textContent).toContain('Estás en pruebas: los clientes ven el pago, pero no se cobra nada.');
    expect(s.save()?.textContent?.trim()).toBe('Guardar');
    await s.show(SAVED, 2);
    expect(s.field('environment-live-why')?.textContent?.trim()).toBe('El entorno Real solo se puede elegir en el Hub de producción.');
  });
});

describe('SettingsPage (REDSYS-F01, BASE-F05): left with a change discarded', () => {
  itReleasesOnLeave(async () => {
    const s = await setup();
    await s.show(SAVED);
    return { ...s, change: () => ionChecked(s.field('table_payments'), true), shown: () => s.field('table_payments')?.checked };
  });
});
