import { useLive } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { raceRemoval } from './removal-race';
import { errorFrame, flush, mountInShell } from './mount-in-shell';

const SESSION = { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [], language: 'en' };

/** A part of the screen that follows the record by its id and says its own failure. */
const Part = {
  setup() {
    const { error } = useLive('customer.consent.history', () => ({ customer_id: 'c1', limit: 50 }));
    return () => h('section', [error.value ? h('p', { role: 'alert' }, error.value.message) : null]);
  },
};

/** A screen that follows the record `c1`, saying its failure in an inline notice when `warns`, with `parts` in it. */
async function screen({ warns = false, parts = false } = {}) {
  const Screen = {
    setup() {
      const { error } = useLive('customer.customer.detail', () => ({ id: 'c1' }));
      return () => h('div', [warns && error.value ? h('div', { class: 'inline-feedback' }, error.value.message) : null, parts ? h(Part) : null]);
    },
  };
  const mounted = await mountInShell(Screen, {}, { path: '/', session: SESSION, messages: { en: {}, es: {} } });
  await mounted.live();
  return mounted;
}

const race = (mounted: Awaited<ReturnType<typeof screen>>) => ({
  net: mounted.net,
  record: 'c1',
  code: 'not_found',
  saysGone: () => false,
  remove: async () => void mounted.client.api.call('customer.customer.delete', { id: 'c1' }),
  answer: {},
  settle: flush,
  root: mounted.wrapper.element,
});

describe('raceRemoval', () => {
  it.each(['notice', 'answer'] as const)('counts an inline notice painted meanwhile in the screen\'s own root, which its test did not look for (first by the %s)', async (first) => {
    const mounted = await screen({ warns: true });
    expect(mounted.wrapper.element.isConnected).toBe(false);
    expect(await raceRemoval(first, race(mounted))).toBe(true);
  });

  it.each(['notice', 'answer'] as const)('counts the failure of a part of the screen that follows the record by its id (first by the %s)', async (first) => {
    expect(await raceRemoval(first, race(await screen({ parts: true })))).toBe(true);
  });

  it('counts nothing when neither the screen nor its parts say anything, nor for a read that only filters by the record', async () => {
    expect(await raceRemoval('notice', race(await screen()))).toBe(false);
    expect(await raceRemoval('notice', { ...race(await screen({ parts: true })), filtered: ['customer.consent.history'] })).toBe(false);
  });

  it('does not count a notice that was already on screen before the removal', async () => {
    const mounted = await screen({ parts: true });
    mounted.net.lastStream().push(errorFrame(mounted.subId('customer.consent.history'), 'boom'));
    await flush();
    expect(await raceRemoval('notice', race(mounted))).toBe(false);
  });

  it('refuses to race a record that no live read of the screen names', async () => {
    await expect(raceRemoval('notice', { ...race(await screen()), record: 'c2' })).rejects.toThrow('no live read names the record c2');
  });
});
