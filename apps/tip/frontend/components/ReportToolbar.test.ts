// The report's toolbar: the period, the view and «Export», an icon named by its label; the view «To pay» has no period.
import { describe, expect, it } from 'vitest';

import { flush } from '../../../../base/frontend/__tests__/mount-in-shell';
import { mountTip } from '../__tests__/mount-tip';
import type { Period } from '../composables/usePeriod';
import type { ReportView } from '../lib/report';
import ReportToolbar from './ReportToolbar.vue';

async function setup(props: { view?: ReportView; period?: Period | null; canExport?: boolean } = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountTip(ReportToolbar, { locale, props: { view: 'person', period: 'today', canExport: true, ...props } });
  const options = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"] ion-select-option`).map((option) => option.text());
  async function choose(testid: string, value: string) {
    m.find(testid).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  }
  return { ...m, options, choose };
}

describe('ReportToolbar', () => {
  it('offers the period, the three views and «Export» as an icon', async () => {
    const s = await setup();
    expect(s.options('tip-report-period')).toEqual(['Today', '7 days', '30 days']);
    expect(s.options('tip-report-by')).toEqual(['By person', 'By shift', 'To pay']);
    const exportButton = s.find('tip-report-export');
    expect([exportButton.text(), exportButton.attributes('aria-label'), exportButton.attributes('title')]).toEqual(['', 'Export', 'Export']);
  });

  it('says what was picked and asks to export; «Export» is off while there is nothing to save', async () => {
    const s = await setup();
    await s.choose('tip-report-period', 'week');
    await s.choose('tip-report-by', 'due');
    await s.find('tip-report-export').trigger('click');
    expect([s.wrapper.emitted('pickPeriod'), s.wrapper.emitted('pickView'), s.wrapper.emitted('export')]).toEqual([[['week']], [['due']], [[]]]);
    const off = await setup({ canExport: false });
    expect((off.find('tip-report-export').element as HTMLIonButtonElement).disabled).toBe(true);
  });

  it('without a period, as in «To pay», there is no period to pick', async () => {
    const s = await setup({ view: 'due', period: null });
    expect(s.find('tip-report-period').exists()).toBe(false);
    expect((s.find('tip-report-by').element as HTMLIonSelectElement).value).toBe('due');
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    expect(s.options('tip-report-by')).toEqual(['Por persona', 'Por turno', 'Por pagar']);
    expect(s.find('tip-report-export').attributes('aria-label')).toBe('Exportar');
  });
});
