import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, shallowRef } from 'vue';

import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';
import { expectHeard } from '../../../../base/frontend/__tests__/native-button';
import { click, mountInvoice } from '../__tests__/mount-invoice';
import { screen } from '../__tests__/screen';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import type { TemplateMenu } from '../composables/useTemplateMenu';
import { plain } from '../lib/format';
import SheetTemplatePicker from './SheetTemplatePicker.vue';

vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
vi.mock('../../../../base/frontend/lib/desktop', () => import('../__tests__/screen'));

async function setup(size: { phone?: boolean; desktop?: boolean } = {}, canChoose = true, attachTo?: HTMLElement) {
  Object.assign(screen, { phone: false, desktop: false, ...size });
  const present = vi.fn();
  const templates = { name: ref('Renovations'), canChoose: ref(canChoose) } as unknown as SheetTemplates;
  const menu = { present, open: shallowRef(false), kind: shallowRef('choose') } as unknown as TemplateMenu;
  const m = await mountInvoice(defineComponent(() => () => h(SheetTemplatePicker, { templates, menu })), { attachTo });
  return { ...m, menu, present, button: () => m.find('sheet-template') };
}

describe('SheetTemplatePicker', () => {
  it('on a desktop it says the sheet’s template and opens the list beside it', async () => {
    const s = await setup({ desktop: true });
    expect(plain(s.button().text())).toBe('Renovations');
    expect(accessibleName(s.button().element)).toBe('Template: Renovations');
    expect(s.button().attributes('title')).toBe('Template: Renovations');
    expect([s.button().attributes('aria-haspopup'), s.button().attributes('aria-expanded')]).toEqual(['menu', 'false']);
    await click(s.button().element);
    expect(s.present).toHaveBeenCalledWith('choose', expect.any(Event));
  });

  it('on a phone it is a row of the bar’s menu', async () => {
    const s = await setup({ phone: true });
    expect(accessibleName(s.button().element)).toBe('Template');
    await click(s.button().element);
    expect(s.present).toHaveBeenCalledWith('choose');
  });

  it('is not on a tablet, where «⋮» has the list, nor without templates', async () => {
    expect((await setup()).button().exists()).toBe(false);
    expect((await setup({ desktop: true }, false)).button().exists()).toBe(false);
    expect((await setup({ phone: true }, false)).button().exists()).toBe(false);
  });

  it('a screen reader hears it expanded while its list is open', async () => {
    const s = await setup({ desktop: true }, true, document.body);
    const button = () => s.button().element;
    await expectHeard(button, 'aria-expanded', 'false');
    s.menu.open.value = true;
    await expectHeard(button, 'aria-expanded', 'true');
    s.wrapper.unmount();
  });
});
