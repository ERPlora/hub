// «To» and «Cc» of a draft (EMAIL_INBOX-F12, F13): each address a chip with its name when it came from the customers,
// removed with its cross; an address typed becomes a chip at Enter, a comma or leaving the field; Backspace on the
// empty field takes the last one off; while typing, the customers that match are offered, and picking one keeps its name.
import { describe, expect, it, vi } from 'vitest';

import { click, flush, mountInbox, words } from '../__tests__/mount-inbox';
import RecipientChips from './RecipientChips.vue';

const LUCIA = { address: 'lucia@cliente.example', name: 'Lucía Ferrer' };

async function mountChips(props: Record<string, unknown> = {}) {
  const m = await mountInbox(RecipientChips, { props: { modelValue: [LUCIA], label: 'To', testid: 'to', ...props } });
  const input = () => m.find('to-input').element as HTMLInputElement;
  const type = async (value: string) => {
    input().value = value;
    input().dispatchEvent(new Event('input'));
    await flush();
  };
  const key = async (name: string) => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    await flush();
  };
  const changes = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
  return { ...m, input, type, key, changes };
}

describe('RecipientChips', () => {
  it('shows each address by its name, with the address on hover, and the field named by its label', async () => {
    const m = await mountChips();
    expect(words(m.find('to-chip-0').element)).toContain('Lucía Ferrer');
    expect(m.find('to-chip-0-name').attributes('title')).toBe('lucia@cliente.example');
    expect(m.input().getAttribute('aria-labelledby')).toBe(m.find('to-label').attributes('id'));
    expect(words(m.find('to-label').element)).toBe('To');
  });

  it('marks the chip of an address a send refused', async () => {
    const m = await mountChips({ modelValue: [LUCIA, { address: 'owner@@example', name: '' }], refused: ['owner@@example'] });
    expect(m.find('to-chip-0').classes()).not.toContain('ei-recipients__chip--refused');
    expect(m.find('to-chip-1').classes()).toContain('ei-recipients__chip--refused');
  });

  it('removes one with its cross, named by whom it removes', async () => {
    const m = await mountChips();
    const cross = m.find('to-chip-0-remove');
    expect([cross.attributes('aria-label'), cross.attributes('title')]).toEqual(['Remove Lucía Ferrer', 'Remove Lucía Ferrer']);
    await click(cross.element);
    expect(m.changes()).toEqual([[]]);
  });

  it('makes a chip of what is typed at Enter, at a comma and when the field is left', async () => {
    const m = await mountChips({ modelValue: [] });
    await m.type('jorge@x.example');
    await m.key('Enter');
    await m.type('ana@x.example,');
    await m.type('pablo@x.example');
    m.input().dispatchEvent(new Event('blur'));
    await flush();
    expect(m.changes().at(-1)).toEqual([
      { address: 'jorge@x.example', name: '' },
      { address: 'ana@x.example', name: '' },
      { address: 'pablo@x.example', name: '' },
    ]);
    expect(m.changes()).toHaveLength(3);
  });

  it('makes one chip with its name of «Name <address>» pasted from a mail program', async () => {
    const m = await mountChips({ modelValue: [] });
    await m.type('Ana López <ana.lopez@gmail.com>');
    await m.key('Enter');
    await m.type('"Ferrer, Lucía" <lucia@cliente.example>; <pablo@x.example>,');
    expect(m.changes()).toEqual([
      [{ address: 'ana.lopez@gmail.com', name: 'Ana López' }],
      [
        { address: 'ana.lopez@gmail.com', name: 'Ana López' },
        { address: 'lucia@cliente.example', name: 'Ferrer, Lucía' },
        { address: 'pablo@x.example', name: '' },
      ],
    ]);
    expect(words(m.find('to-chip-0').element)).toContain('Ana López');
  });

  it('makes one chip per address of a named list pasted one per line, which the field gets on a single line', async () => {
    const m = await mountChips({ modelValue: [] });
    await m.type('Lucía Ferrer <lucia@cliente.example> Nuño Peña <nuno@cliente.example> Pepe Gil <pepe@cliente.example>');
    expect(m.changes()).toEqual([
      [
        { address: 'lucia@cliente.example', name: 'Lucía Ferrer' },
        { address: 'nuno@cliente.example', name: 'Nuño Peña' },
        { address: 'pepe@cliente.example', name: 'Pepe Gil' },
      ],
    ]);
    expect(m.input().value).toBe('');
  });

  it('waits for the end of a quoted name before a comma in it makes a chip', async () => {
    const m = await mountChips({ modelValue: [] });
    await m.type('"Ferrer, Lu');
    expect(m.changes()).toEqual([]);
    expect(m.input().value).toBe('"Ferrer, Lu');
  });

  it('takes the last one off with Backspace on the empty field', async () => {
    const m = await mountChips();
    await m.key('Backspace');
    expect(m.changes()).toEqual([[]]);
  });

  it('offers the customers that match while typing and keeps the name of the one picked', async () => {
    const suggest = vi.fn().mockResolvedValue([{ address: 'pedidos@frutas.example', name: 'Frutas Dávila' }]);
    const m = await mountChips({ modelValue: [], suggest });
    await m.type('fru');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await flush();
    expect(suggest).toHaveBeenCalledWith('fru');
    const options = m.wrapper.findAll(`#${m.input().getAttribute('list')} option`);
    expect(options.map((option) => [option.attributes('value'), option.text()])).toEqual([['pedidos@frutas.example', 'Frutas Dávila']]);
    await m.type('pedidos@frutas.example');
    expect(m.changes()).toEqual([[{ address: 'pedidos@frutas.example', name: 'Frutas Dávila' }]]);
  });

  it('is read only while locked', async () => {
    const m = await mountChips({ disabled: true });
    expect(m.input().disabled).toBe(true);
    expect(m.find('to-chip-0-remove').exists()).toBe(false);
  });
});
