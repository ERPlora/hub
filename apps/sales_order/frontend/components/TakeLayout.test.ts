import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import TakeLayout from './TakeLayout.vue';

describe('TakeLayout', () => {
  it('lays the products, the order beside them and the bar that opens it on a narrow screen', () => {
    const wrapper = mount(TakeLayout, {
      slots: { default: () => h('p', 'products'), aside: () => h('p', 'order'), bar: () => h('p', 'bar') },
    });
    expect(wrapper.find('.take-layout__main').text()).toBe('products');
    expect(wrapper.find('.take-layout__aside').text()).toBe('order');
    expect(wrapper.find('.take-layout__bar').text()).toBe('bar');
  });
});
