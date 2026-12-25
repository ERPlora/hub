// A tag's colour as a dot before its name (CUSTOMER-F06, F28): a colour of the theme paints its dot; one stored before
// the form offered the theme's colours paints a grey one. The dot is decoration: the name is what is read.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import ColorDot from './ColorDot.vue';

const draw = (color: string) => mount(ColorDot, { props: { color }, slots: { default: () => h('b', 'Loyal') }, attrs: { 'data-testid': 'x' } });

describe('ColorDot', () => {
  it('paints the dot of a theme colour before the name', () => {
    const wrapper = draw('danger');
    const dot = wrapper.get('.customer-color-dot');
    expect(dot.classes()).toContain('customer-color-dot--danger');
    expect(dot.attributes('aria-hidden')).toBe('true');
    expect(wrapper.text()).toBe('Loyal');
    expect(wrapper.attributes('data-testid')).toBe('x');
  });

  it('a colour outside the theme gets a plain dot, never a class of its own', () => {
    const dot = draw('#ff00aa').get('.customer-color-dot');
    expect(dot.classes()).toEqual(['customer-color-dot']);
  });
});
