import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import SheetPaper from './SheetPaper.vue';

const paper = (look?: { color: string; logo: string }) => mount(SheetPaper, { props: { look }, attrs: { 'data-testid': 'paper' }, slots: { default: '<p>Rows</p>' } });

describe('SheetPaper', () => {
  it('is the paper of a sheet, in the colour of its template', () => {
    const wrapper = paper({ color: '#aa3300', logo: '' });
    expect([wrapper.element.tagName, wrapper.attributes('data-testid'), wrapper.text()]).toEqual(['ARTICLE', 'paper', 'Rows']);
    expect(wrapper.classes()).toEqual(['sheet-paper', 'sheet-paper--look']);
    expect((wrapper.element as HTMLElement).style.getPropertyValue('--invoice-paper-color')).toBe('#aa3300');
  });

  it('without a colour it keeps the theme’s', () => {
    for (const wrapper of [paper({ color: '', logo: '/a.png' }), paper()]) {
      expect(wrapper.classes()).toEqual(['sheet-paper']);
      expect((wrapper.element as HTMLElement).style.getPropertyValue('--invoice-paper-color')).toBe('');
    }
  });
});
