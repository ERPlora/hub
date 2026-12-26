// PRICING-F10: a tier of a «Tiered» rule asks from which quantity it counts and its percent, and is taken away with its ✕.
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountPricing, settle } from '../__tests__/mount-pricing';
import RuleTierRow from './RuleTierRow.vue';

type Control = HTMLElement & { errorText?: string };

async function setup(props: Record<string, unknown> = {}) {
  const m = await mountPricing(RuleTierRow, { props: { index: 1, min: '3', percent: '10', removable: true, errors: {}, showError: false, ...props } });
  await settle();
  return { ...m, field: (name: string) => m.wrapper.find(`[data-testid="pricing-rule-form-tier-1-${name}"]`) };
}

describe('RuleTierRow', () => {
  it('says each value typed', async () => {
    const s = await setup();
    await ionValue(s.field('min_quantity').element as HTMLElement, '6', 'ionInput');
    await ionValue(s.field('percent').element as HTMLElement, '15,5', 'ionInput');
    expect(s.wrapper.emitted('change')).toEqual([[{ min: '6' }], [{ percent: '15,5' }]]);
  });

  it('its ✕ takes the tier away: an icon, with its name for a screen reader and under the pointer', async () => {
    const s = await setup();
    const remove = s.field('remove');
    expect([remove.text(), remove.attributes('aria-label'), remove.attributes('title')]).toEqual(['', 'Remove tier', 'Remove tier']);
    await click(remove.element as HTMLElement);
    expect(s.wrapper.emitted('remove')).toHaveLength(1);
  });

  it('the only tier has no ✕', async () => {
    expect((await setup({ removable: false })).field('remove').exists()).toBe(false);
  });

  it('says what the server refuses of each value under it', async () => {
    const s = await setup({ errors: { 'tiers.1.min_quantity': 'Too low.', 'tiers.1.percent': 'Too high.' } });
    const said = (name: string) => (s.field(name).element as Control).errorText;
    expect([said('min_quantity'), said('percent')]).toEqual(['Too low.', 'Too high.']);
  });
});
