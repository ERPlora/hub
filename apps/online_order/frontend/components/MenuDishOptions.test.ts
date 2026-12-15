// MenuDishOptions (ONLINE_ORDER-F04): the options of a dish picked in a set menu, under its course on the table's page.
// The dish's name and each of its groups as a dish sold on its own shows them; while they load, a line that says so;
// when they could not be read, the error with «Retry». A dish whose product has no groups shows nothing.
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountInShell } from '../__tests__/mount-online-order';
import { MONEY, SAUCES, VISITOR } from '../__tests__/table-page';
import en from '../locale/en.json';
import es from '../locale/es.json';
import MenuDishOptions from './MenuDishOptions.vue';

const HAKE = { id: 'c1', name: 'Hake' };

async function setup(groups: object, picks: string[] = []) {
  return mountInShell(
    MenuDishOptions,
    { props: { dish: HAKE, groups, choice: { picks, refused: null }, money: MONEY }, session: VISITOR },
    { path: '/p/casa-pepe/order/code', session: VISITOR, messages: { en, es } },
  );
}

const find = (s: Awaited<ReturnType<typeof setup>>, testid: string) => s.wrapper.find(`[data-testid="${testid}"]`);

describe('MenuDishOptions', () => {
  it('names the dish above each of its groups, and sends a tap up with its group', async () => {
    const s = await setup({ state: 'ready', groups: [SAUCES] }, ['o2']);
    expect(find(s, 'oo-menu-dish-options-c1').text()).toContain('Hake');
    expect(find(s, 'oo-pick-group-g1').html()).toContain('Sauces');
    await ionValue(find(s, 'oo-pick-check-o1').element, true);
    expect(s.wrapper.emitted('tap')).toEqual([[SAUCES, 'o1']]);
  });

  it('says its options are loading', async () => {
    const s = await setup({ state: 'loading' });
    expect(find(s, 'oo-menu-dish-options-loading-c1').text()).toBe('Loading its options…');
  });

  it('says they could not be read, and asks for them again on Retry', async () => {
    const s = await setup({ state: 'error' });
    expect(find(s, 'oo-menu-dish-options-error-c1').text()).toContain('Its options could not be loaded.');
    await click(find(s, 'oo-menu-dish-options-retry-c1').element);
    expect(s.wrapper.emitted('retry')).toHaveLength(1);
  });

  it('shows nothing for a dish without options', async () => {
    const s = await setup({ state: 'ready', groups: [] });
    expect(find(s, 'oo-menu-dish-options-c1').exists()).toBe(false);
  });
});
