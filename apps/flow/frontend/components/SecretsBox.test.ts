// «Secrets» (WORKBOOK FLOW-F26; the old module's box inside «Call another system»): the names of the
// business's secrets, live; a name and a value to save one, whose value is never shown again; × deletes
// one after asking. Without the server's key it says so and saves nothing.
import { describe, expect, it, vi } from 'vitest';

import { click, ionValue, mountFlow, settle } from '../__tests__/mount-flow';
import SecretsBox from './SecretsBox.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), toastSuccess: vi.fn(async () => undefined) }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<typeof import('@erplora/ui/shell')>()), toastSuccess: mocks.toastSuccess }));

const OP = 'flow.secret.list';
const ROW = { id: 'x1', name: 'STRIPE_KEY', created_at: '2026-10-15T10:00:00+02:00', updated_at: '2026-10-15T10:00:00+02:00', updated_by: 'ana' };

async function setup(rows = [ROW], available = true, locale: 'en' | 'es' = 'en') {
  const m = await mountFlow(SecretsBox, { props: { testid: 'flow-secrets' }, locale });
  await m.live();
  await m.result(OP, { rows, available });
  return m;
}

describe('SecretsBox', () => {
  it('lists the names, never a value', async () => {
    const m = await setup();
    expect(m.find('flow-secrets-name-STRIPE_KEY').text()).toBe('STRIPE_KEY');
    expect((m.find('flow-secrets-value').element as HTMLElement & { type: string }).type).toBe('password');
  });

  it('saves a secret and says its value cannot be shown again', async () => {
    mocks.toastSuccess.mockClear();
    const m = await setup([]);
    m.answerBy({ '/api/flow/secrets': [200, ROW] });
    await ionValue(m.find('flow-secrets-name').element, ' STRIPE_KEY ', 'ionInput');
    await ionValue(m.find('flow-secrets-value').element, 'sk_live_1', 'ionInput');
    await click(m.find('flow-secrets-save').element);
    await settle();
    expect(m.sent().filter((call) => call.path === '/api/flow/secrets').map((call) => call.body)).toEqual([{ name: 'STRIPE_KEY', value: 'sk_live_1' }]);
    expect(mocks.toastSuccess).toHaveBeenCalledWith('STRIPE_KEY saved. Its value can no longer be shown.');
    expect((m.find('flow-secrets-value').element as unknown as { value: string }).value).toBe('');
  });

  it('«Save secret» tapped twice in a row, or Enter twice, saves once and waits with a spinner meanwhile; pressed again later, it saves again', async () => {
    const m = await setup([]);
    const held: Array<(response: Response) => void> = [];
    m.net.onApi(() => new Promise<Response>((resolve) => held.push(resolve)));
    const saves = () => m.sent().filter((call) => call.path === '/api/flow/secrets');
    const button = () => m.find('flow-secrets-save').element as HTMLElement & { disabled?: boolean };
    const type = async () => {
      await ionValue(m.find('flow-secrets-name').element, 'STRIPE_KEY', 'ionInput');
      await ionValue(m.find('flow-secrets-value').element, 'sk_live_1', 'ionInput');
    };
    await type();
    // Two taps before Vue or Ionic paint anything in between, then Enter twice in the name.
    button().dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    button().dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    m.find('flow-secrets-name').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    m.find('flow-secrets-name').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
    expect(saves()).toHaveLength(1);
    expect(button().disabled).toBe(true);
    expect(button().querySelector('ion-spinner[slot="start"]')).not.toBeNull();

    held.shift()?.(Response.json(ROW, { status: 200 }));
    await settle();
    expect(button().disabled).toBe(false);
    expect(button().querySelector('ion-spinner')).toBeNull();

    await type();
    await click(button());
    expect(saves().map((call) => call.body)).toEqual([
      { name: 'STRIPE_KEY', value: 'sk_live_1' },
      { name: 'STRIPE_KEY', value: 'sk_live_1' },
    ]);
  });

  it('a refusal shows next to its field and keeps what was typed', async () => {
    const m = await setup([]);
    m.answerBy({ '/api/flow/secrets': [422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { name: 'String should match pattern' } } }] });
    await ionValue(m.find('flow-secrets-name').element, '1BAD', 'ionInput');
    await ionValue(m.find('flow-secrets-value').element, 'v', 'ionInput');
    await click(m.find('flow-secrets-save').element);
    await settle();
    expect(m.find('flow-secrets-problem').text()).toBe('Use capitals, digits and _, starting with a letter (STRIPE_KEY).');
    expect((m.find('flow-secrets-value').element as unknown as { value: string }).value).toBe('v');

    // A name typed again takes the reason away at once, before «Save secret» (hub#3322).
    m.find('flow-secrets-name').element.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(m.find('flow-secrets-name').element, 'GOOD_KEY', 'ionInput');
    expect(m.find('flow-secrets-problem').exists()).toBe(false);
  });

  it('a name in small letters goes as typed, so it is refused and nothing is saved under another name (hub#3418)', async () => {
    mocks.toastSuccess.mockClear();
    const m = await setup([]);
    m.answerBy({ '/api/flow/secrets': [422, { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { name: 'String should match pattern' } } }] });
    await ionValue(m.find('flow-secrets-name').element, 'stripe_key', 'ionInput');
    await ionValue(m.find('flow-secrets-value').element, 'sk_live_1', 'ionInput');
    await click(m.find('flow-secrets-save').element);
    await settle();
    expect(m.sent().filter((call) => call.path === '/api/flow/secrets').map((call) => call.body)).toEqual([{ name: 'stripe_key', value: 'sk_live_1' }]);
    expect(m.find('flow-secrets-problem').text()).toBe('Use capitals, digits and _, starting with a letter (STRIPE_KEY).');
    expect((m.find('flow-secrets-name').element as unknown as { value: string }).value).toBe('stripe_key');
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('a refusal that names no field is said too, and typing does not take it away', async () => {
    const m = await setup([]);
    const busy = 'The business is busy. Try again.';
    m.answerBy({ '/api/flow/secrets': [409, { error: { code: 'base.hub_busy', message: busy } }] });
    await ionValue(m.find('flow-secrets-name').element, 'STRIPE_KEY', 'ionInput');
    await ionValue(m.find('flow-secrets-value').element, 'sk_live_1', 'ionInput');
    await click(m.find('flow-secrets-save').element);
    await settle();
    expect(m.find('flow-secrets-problem').text()).toBe(busy);
    m.find('flow-secrets-name').element.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(m.find('flow-secrets-name').element, 'OTHER_KEY', 'ionInput');
    expect(m.find('flow-secrets-problem').text()).toBe(busy);
  });

  it('a name or a value missing is said until both are typed', async () => {
    const m = await setup([]);
    const typed = async (field: string, value: string) => {
      m.find(`flow-secrets-${field}`).element.dispatchEvent(new Event('input', { bubbles: true }));
      await ionValue(m.find(`flow-secrets-${field}`).element, value, 'ionInput');
    };
    await click(m.find('flow-secrets-save').element);
    expect(m.find('flow-secrets-problem').text()).toBe('Write a name and a value.');
    await typed('name', 'STRIPE_KEY');
    expect(m.find('flow-secrets-problem').exists()).toBe(true);
    await typed('value', 'sk_live_1');
    expect(m.find('flow-secrets-problem').exists()).toBe(false);
    await typed('name', '');
    await typed('value', '');
    await click(m.find('flow-secrets-save').element);
    expect(m.find('flow-secrets-problem').text()).toBe('Write a name and a value.');
  });

  it('deletes one after asking', async () => {
    mocks.confirm.mockResolvedValue(true);
    const m = await setup();
    m.answerBy({ '/api/flow/secrets/delete': [200, { id: 'x1' }] });
    const forget = m.find('flow-secrets-delete-STRIPE_KEY');
    expect(forget.attributes('title')).toBeDefined();
    expect(forget.attributes('title')).toBe(forget.attributes('aria-label'));
    await click(forget.element);
    await settle();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: 'Yes, delete it' }));
    expect(m.sent().filter((call) => call.path === '/api/flow/secrets/delete').map((call) => call.body)).toEqual([{ name: 'STRIPE_KEY' }]);
  });

  it('without the server\'s key it says so and offers nothing to save', async () => {
    const m = await setup([], false);
    expect(m.find('flow-secrets-unavailable').text()).toBe('This server cannot keep secrets yet: its encryption key is missing.');
    expect(m.find('flow-secrets-save').exists()).toBe(false);
  });

  it('without the key it says so in Spanish as soon as it opens, before anything is pressed', async () => {
    const m = await setup([ROW], false, 'es');
    expect(m.find('flow-secrets-unavailable').text()).toBe('Este servidor todavía no puede guardar secretos: le falta su clave de cifrado.');
    expect(m.find('flow-secrets-name').exists()).toBe(false);
    expect(m.find('flow-secrets-value').exists()).toBe(false);
    expect(m.find('flow-secrets-name-STRIPE_KEY').text()).toBe('STRIPE_KEY');
    expect(m.sent().filter((call) => call.path === '/api/flow/secrets')).toEqual([]);
  });
});
