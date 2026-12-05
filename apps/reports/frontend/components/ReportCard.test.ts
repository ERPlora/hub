import { describe, expect, it } from 'vitest';

import { flush, mountReports } from '../__tests__/mount-reports';
import { reportRow } from '../__tests__/fixtures';
import { popoverStub } from '../__tests__/popover';
import ReportCard from './ReportCard.vue';

const slowPopover = popoverStub('by-hand');

async function setup(canManage = true, popover = popoverStub()) {
  const m = await mountReports(ReportCard, {
    props: { report: reportRow(), canManage, calculated: 'Dec 5, 2026, 11:00 AM' },
    stubs: { IonPopover: popover, IonLabel: { template: '<span><slot /></span>' } },
  });
  return m;
}

describe('ReportCard', () => {
  it('is an opaque entity card that opens from its title', async () => {
    const m = await setup();
    const card = m.wrapper.get('[data-report-id="r1"]');
    expect(card.classes()).toContain('ep-surface');
    expect(card.classes()).not.toContain('ep-glass');
    expect(card.text()).toContain('November review');
    expect(card.text()).toContain('2 blocks');
    expect(card.text()).toContain('Saved by Ana');
    expect(card.text()).toContain('Calculated Dec 5, 2026, 11:00 AM');
    await m.wrapper.get('[data-testid="report-open-r1"]').trigger('click');
    expect(m.wrapper.emitted('open')).toEqual([[reportRow()]]);
  });

  it('offers Rename, Duplicate and Delete with icon and text in its menu', async () => {
    const m = await setup();
    const more = m.wrapper.get('[data-testid="report-menu-r1"]');
    expect([more.text(), more.attributes('aria-label'), more.attributes('title')]).toEqual(['', 'Report actions', 'Report actions']);
    await more.trigger('click');
    const labels = { rename: 'Rename', duplicate: 'Duplicate', delete: 'Delete' };
    for (const action of ['rename', 'duplicate', 'delete'] as const) {
      const item = m.wrapper.get(`[data-testid="report-${action}-r1"]`);
      expect(item.find('ion-icon').exists()).toBe(true);
      expect(item.text()).toBe(labels[action]);
      await item.trigger('click');
      await flush();
      expect(m.wrapper.emitted(action)).toHaveLength(1);
      await more.trigger('click');
    }
  });

  it('has no management menu for a viewer', async () => {
    const m = await setup(false);
    expect(m.find('report-menu-r1').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const m = await mountReports(ReportCard, {
      locale: 'es',
      props: { report: reportRow(), canManage: true, calculated: '5 dic 2026, 11:00' },
    });
    expect(m.wrapper.text()).toContain('Guardado por Ana');
    expect(m.wrapper.text()).toContain('Calculado 5 dic 2026, 11:00');
    expect(m.find('report-menu-r1').attributes('aria-label')).toBe('Acciones del informe');
  });

  it('acts on the chosen option once its menu has gone, so a dialog it opens keeps the keyboard', async () => {
    const m = await setup(true, slowPopover);
    await m.find('report-menu-r1').trigger('click');
    await m.find('report-rename-r1').trigger('click');
    m.wrapper.findComponent(slowPopover).vm.$emit('willDismiss');
    await flush();
    expect(m.wrapper.emitted('rename')).toBeUndefined();
    m.wrapper.findComponent(slowPopover).vm.$emit('didDismiss');
    expect(m.wrapper.emitted('rename')).toEqual([[reportRow()]]);
  });

  it('keeps its menu open when opened again while its last closing is still finishing', async () => {
    const m = await setup(true, slowPopover);
    await m.find('report-menu-r1').trigger('click');
    await m.find('report-duplicate-r1').trigger('click');
    await m.find('report-menu-r1').trigger('click');
    m.wrapper.findComponent(slowPopover).vm.$emit('didDismiss');
    await flush();
    expect(m.wrapper.emitted('duplicate')).toEqual([[reportRow()]]);
    expect(m.find('report-duplicate-r1').exists()).toBe(true);
    m.wrapper.findComponent(slowPopover).vm.$emit('willDismiss');
    await flush();
    expect(m.find('report-duplicate-r1').exists()).toBe(false);
  });
});
