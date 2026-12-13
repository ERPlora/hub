// The signal of a table whose order from its QR waits for the staff (ONLINE_ORDER-F05), in «Choose table» and on the
// table button: what it wraps blinks while nobody has tapped that table here, with the QR mark at its corner, an icon
// besides its colour; with reduced motion nothing blinks and the mark stays, fixed.
import { HubIcon } from '@erplora/ui/shell';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import WaitingMark from './WaitingMark.vue';
import source from './WaitingMark.vue?raw';

function setup(props: { blink: boolean; waiting: boolean; label?: string | null }) {
  return mount(WaitingMark, { props, slots: { default: () => h('i', { class: 'wrapped' }) } });
}

describe('WaitingMark', () => {
  it('without an order waiting it only wraps what it holds', () => {
    const w = setup({ blink: false, waiting: false });
    expect(w.find('.wrapped').exists()).toBe(true);
    expect(w.find('[data-testid=pos-waiting-mark]').exists()).toBe(false);
    expect(w.classes()).not.toContain('pos-waiting--blink');
  });

  it('with an order waiting it puts the QR mark at the corner, named for whoever cannot see it', () => {
    const w = setup({ blink: false, waiting: true, label: 'Order to accept' });
    const mark = w.find('[data-testid=pos-waiting-mark]');
    expect(mark.findComponent(HubIcon).props('name')).toBe('ion:qr-code-outline');
    expect([mark.attributes('role'), mark.attributes('aria-label'), mark.attributes('title')]).toEqual([
      'img',
      'Order to accept',
      'Order to accept',
    ]);
    expect(w.classes()).not.toContain('pos-waiting--blink');
  });

  it('a mark whose words the button already says is hidden from a screen reader', () => {
    const mark = setup({ blink: true, waiting: true }).find('[data-testid=pos-waiting-mark]');
    expect([mark.attributes('aria-hidden'), mark.attributes('role'), mark.attributes('aria-label')]).toEqual([
      'true',
      undefined,
      undefined,
    ]);
  });

  it('blinks while unseen, and with reduced motion keeps the mark fixed', () => {
    expect(setup({ blink: true, waiting: true }).classes()).toContain('pos-waiting--blink');
    expect(source).toMatch(/\.pos-waiting--blink\s*\{[^}]*animation:[^}]*infinite/s);
    expect(source).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.pos-waiting--blink\s*\{\s*animation: none;/s);
  });
});
