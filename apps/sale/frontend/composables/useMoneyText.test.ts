// `useMoneyText()`: an amount in cents written in the business's money and the page's language, the one way the till's
// screens write money from their script.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { business, JAPANESE, mountSale } from '../__tests__/mount-sale';
import { plain } from '../lib/format';
import { useMoneyText } from './useMoneyText';

const Amounts = defineComponent({
  setup() {
    const money = useMoneyText();
    return () => h('p', { 'data-testid': 'amounts' }, [money(1250), money(null), money(undefined)].join(' | '));
  },
});

async function written(options: Parameters<typeof mountSale>[1] = {}): Promise<string> {
  const m = await mountSale(Amounts, options);
  await m.live();
  return plain(m.find('amounts').text());
}

describe('useMoneyText', () => {
  it('writes cents in the business’s money as the page’s language does, and no amount as a dash', async () => {
    expect(await written()).toBe('€12.50 | — | —');
    expect(await written({ locale: 'es' })).toBe('12,50 € | — | —');
  });

  it('in the business’s own currency: yen have no decimals', async () => {
    expect(await written({ business: business(JAPANESE) })).toBe('¥1,250 | — | —');
  });
});
