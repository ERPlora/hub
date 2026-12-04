import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, shallowRef } from 'vue';

import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';
import { click, mountInvoice } from '../__tests__/mount-invoice';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import type { TemplateMenu } from '../composables/useTemplateMenu';
import SheetMore from './SheetMore.vue';

const media = vi.hoisted(() => ({ phone: false }));
vi.mock('../../../../base/frontend/lib/phone', async () => {
  const { ref: vueRef } = await import('vue');
  return { usePhone: () => vueRef(media.phone), useDesktop: () => vueRef(false) };
});

async function setup(options: { phone?: boolean; keep?: boolean; more?: boolean } = {}) {
  media.phone = options.phone ?? false;
  const pick = vi.fn();
  const present = vi.fn();
  const templates = { canKeep: options.keep ?? true } as unknown as SheetTemplates;
  const menu = { pick, present, offersMore: ref(options.more ?? true), open: shallowRef(false), kind: shallowRef('more') } as unknown as TemplateMenu;
  const m = await mountInvoice(defineComponent(() => () => h(SheetMore, { templates, menu })));
  return { ...m, pick, present };
}

describe('SheetMore', () => {
  it('is the sheet’s «⋮», by its icon alone', async () => {
    const s = await setup();
    const more = s.find('sheet-more');
    expect([accessibleName(more.element), more.text()]).toEqual(['More options of the sheet', '']);
    expect(more.attributes('title')).toBe('More options of the sheet');
    await click(more.element);
    expect(s.present).toHaveBeenCalledWith('more', expect.any(Event));
    expect((await setup({ more: false })).find('sheet-more').exists()).toBe(false);
  });

  it('on a phone the bar’s own menu says «Save as template», for whoever keeps them', async () => {
    const s = await setup({ phone: true });
    expect(s.find('sheet-more').exists()).toBe(false);
    expect(accessibleName(s.find('sheet-template-keep').element)).toBe('Save as template');
    await click(s.find('sheet-template-keep').element);
    expect(s.pick).toHaveBeenCalledWith('keep');
    expect((await setup({ phone: true, keep: false })).find('sheet-template-keep').exists()).toBe(false);
  });
});
