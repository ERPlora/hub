import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, shallowRef } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { overlayStub } from '../__tests__/sheet';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import type { TemplateMenu } from '../composables/useTemplateMenu';
import SheetTemplateWindows from './SheetTemplateWindows.vue';
import TemplateFormModal from './TemplateFormModal.vue';

const OPTIONS = [{ id: 't2', label: 'Weddings', icon: 'ion:document-outline', checked: false }];

async function setup(canKeep = true) {
  const pick = vi.fn();
  const menu = { open: shallowRef(true), anchor: shallowRef(), keeping: shallowRef(false), options: ref(OPTIONS), title: ref('Template'), pick } as unknown as TemplateMenu;
  const templates = { canKeep } as unknown as SheetTemplates;
  const texts = () => ({ notes: '', blocks: [] });
  const Host = defineComponent(() => () => h(SheetTemplateWindows, { templates, menu, texts }));
  const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover'), IonModal: overlayStub('IonModal'), TemplateFormModal: true } });
  return { ...m, menu, pick };
}

describe('SheetTemplateWindows', () => {
  it('lists what the menu offers and says what was picked once it has gone', async () => {
    const s = await setup();
    expect(s.find('sheet-template-menu-t2').html()).toContain('Weddings');
    await click(s.find('sheet-template-menu-t2').element);
    await flush();
    expect(s.menu.open.value).toBe(false);
    expect(s.pick).toHaveBeenCalledWith('t2');
  });

  it('has the window for whoever keeps the templates, and for no one else', async () => {
    const s = await setup();
    const modal = s.wrapper.findComponent(TemplateFormModal);
    expect(modal.props('open')).toBe(false);
    s.menu.keeping.value = true;
    await flush();
    expect(modal.props('open')).toBe(true);
    expect((await setup(false)).wrapper.findComponent(TemplateFormModal).exists()).toBe(false);
  });
});
