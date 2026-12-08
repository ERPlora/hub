import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { flush, mountExpense } from '../__tests__/mount-expense';
import ReportSection from './ReportSection.vue';

describe('ReportSection', () => {
  it('is an opaque panel with its heading, its note and what it holds', async () => {
    const { wrapper } = await mountExpense({
      render: () => h(ReportSection, { title: 'Expenses by month', aside: 'Without VAT', testid: 'months' }, () => h('p', 'chart')),
    });
    const section = wrapper.get('[data-testid="months"]');
    expect(section.classes()).toContain('ep-surface');
    expect(section.get('h2').text()).toBe('Expenses by month');
    expect(section.text()).toContain('Without VAT');
    expect(section.text()).toContain('chart');
    expect(section.find('ion-button').exists()).toBe(false);
  });

  it('opens the list it summarises from an icon-only button named for what it opens', async () => {
    const { wrapper, router } = await mountExpense({
      render: () => h(ReportSection, { title: 'Upcoming due dates', to: '/expense/expenses?paid=false', linkLabel: 'Open the unpaid expenses' }),
    });
    const button = wrapper.get('ion-button');
    expect(button.attributes('aria-label')).toBe('Open the unpaid expenses');
    expect(button.attributes('title')).toBe('Open the unpaid expenses');
    expect(button.text()).toBe('');
    await button.trigger('click');
    await flush();
    expect(router.currentRoute.value.fullPath).toBe('/expense/expenses?paid=false');
  });
});
