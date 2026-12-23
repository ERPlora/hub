// The fields of an email over the composer's text (EMAIL_INBOX-F12, F13): «From» (a reply's account and the person, or
// the accounts a new email may go from), «To» in chips with the customers that match as suggestions, «Cc» behind its
// button unless it already has someone, and «Subject» for a new email.
import { describe, expect, it } from 'vitest';

import { account, click, flush, ionValue, mountInbox, words } from '../__tests__/mount-inbox';
import EmailFields from './EmailFields.vue';
import RecipientChips from './RecipientChips.vue';

const LUCIA = { address: 'lucia@cliente.example', name: 'Lucía Ferrer' };

async function mountFields(props: Record<string, unknown> = {}, customers: unknown[] = []) {
  return mountInbox(EmailFields, {
    props: { to: [LUCIA], cc: [], bcc: [], subject: '', account: 'a1', testid: 'f', from: 'Lucía · citas@salon.example', ...props },
    api: () => Response.json({ rows: customers, total: customers.length, limit: 8, offset: 0 }),
  });
}

describe('EmailFields', () => {
  it('says whom a reply goes from and to, with no subject, and «Cc» behind its button', async () => {
    const m = await mountFields();
    expect(words(m.find('f-from').element)).toBe('From Lucía · citas@salon.example');
    expect(m.wrapper.findAllComponents(RecipientChips).map((chips) => chips.props('label'))).toEqual(['To']);
    expect(m.find('f-subject').exists()).toBe(false);
    await click(m.find('f-cc-toggle').element);
    expect(m.wrapper.findAllComponents(RecipientChips).map((chips) => chips.props('label'))).toEqual(['To', 'Cc']);
    expect(m.find('f-cc-toggle').exists()).toBe(false);
  });

  it('shows «Cc» open when it already has someone', async () => {
    const m = await mountFields({ cc: [LUCIA] });
    expect(m.find('f-cc').exists()).toBe(true);
  });

  it('opens «Cc» and «Bcc» when the Hub puts someone in them after it showed, as a reply to all does', async () => {
    const m = await mountFields();
    await m.wrapper.setProps({ cc: [LUCIA], bcc: [LUCIA] });
    expect([m.find('f-cc').exists(), m.find('f-bcc').exists()]).toEqual([true, true]);
  });

  it('keeps «Bcc» behind its own button, and open when it already has someone', async () => {
    const m = await mountFields();
    expect(m.find('f-bcc').exists()).toBe(false);
    await click(m.find('f-bcc-toggle').element);
    expect(m.wrapper.findAllComponents(RecipientChips).map((chips) => chips.props('label'))).toEqual(['To', 'Bcc']);
    expect(m.find('f-bcc-toggle').exists()).toBe(false);
    expect(m.find('f-cc-toggle').exists()).toBe(true);
    expect((await mountFields({ bcc: [LUCIA] })).find('f-bcc').exists()).toBe(true);
  });

  it('hands each line the addresses a send refused in it', async () => {
    const refused = { to: ['ana@'], cc: [], bcc: ['owner@@example'] };
    const m = await mountFields({ cc: [LUCIA], bcc: [LUCIA], refused });
    expect(m.wrapper.findAllComponents(RecipientChips).map((chips) => chips.props('refused'))).toEqual([['ana@'], [], ['owner@@example']]);
  });

  it('lets a new email choose its account and write its subject', async () => {
    const accounts = [account(), account({ id: 'a2', address: 'pedidos@salon.example' })];
    const m = await mountFields({ from: undefined, accounts, subject: 'Pedido' });
    expect((m.find('f-from').element as HTMLElement & { label?: string }).label).toBe('From');
    await ionValue(m.find('f-from').element, 'a2');
    await ionValue(m.find('f-subject').element, 'Pedido de cítricos', 'ionInput');
    expect(m.wrapper.emitted('update:account')).toEqual([['a2']]);
    expect(m.wrapper.emitted('update:subject')).toEqual([['Pedido de cítricos']]);
  });

  it('suggests the customers with an email that match what is typed', async () => {
    const m = await mountFields({}, [
      { id: 'k1', name: 'Frutas Dávila', email: 'pedidos@frutas.example' },
      { id: 'k2', name: 'Sin correo', email: null },
    ]);
    const suggest = m.wrapper.findComponent(RecipientChips).props('suggest') as (text: string) => Promise<unknown>;
    expect(await suggest('fru')).toEqual([{ address: 'pedidos@frutas.example', name: 'Frutas Dávila' }]);
    await flush();
    expect(m.sent().map((call) => [call.path, call.query])).toEqual([['/api/customer/customers', { search: 'fru', limit: '8' }]]);
  });

  it('says whom a reply goes to without the address to whoever may not see it', async () => {
    const m = await mountFields({ to: [], hiddenTo: 'c•••@correo.example' });
    expect(words(m.find('f-to-hidden').element)).toBe('To c•••@correo.example');
    expect(m.wrapper.findAllComponents(RecipientChips)).toHaveLength(0);
    expect(m.find('f-cc-toggle').exists()).toBe(false);
    expect(m.find('f-bcc-toggle').exists()).toBe(false);
  });

  it('is read only while locked', async () => {
    const m = await mountFields({ disabled: true });
    expect(m.wrapper.findComponent(RecipientChips).props('disabled')).toBe(true);
    expect(m.find('f-cc-toggle').exists()).toBe(false);
    expect(m.find('f-bcc-toggle').exists()).toBe(false);
  });
});
