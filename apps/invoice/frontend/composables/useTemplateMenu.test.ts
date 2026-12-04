import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { mountComposable } from '../__tests__/mount-invoice';
import { RENOVATIONS, WEDDINGS } from '../__tests__/template';
import type { SheetTemplates } from './useSheetTemplates';
import { useTemplateMenu } from './useTemplateMenu';

const media = vi.hoisted(() => ({ desktop: false }));
vi.mock('../../../../base/frontend/lib/phone', async () => {
  const { ref: vueRef } = await import('vue');
  return { usePhone: () => vueRef(false), useDesktop: () => vueRef(media.desktop) };
});

const CHOICES = [RENOVATIONS, WEDDINGS].map(({ id, name }) => ({ id, label: name, icon: 'ion:document-outline', checked: id === 't1' }));

async function setup(options: { desktop?: boolean; keep?: boolean; choose?: boolean } = {}) {
  media.desktop = options.desktop ?? false;
  const choose = vi.fn();
  const templates = { choices: ref(CHOICES), canChoose: ref(options.choose ?? true), canKeep: options.keep ?? true, choose } as unknown as SheetTemplates;
  let menu!: ReturnType<typeof useTemplateMenu>;
  await mountComposable(() => {
    menu = useTemplateMenu(templates);
  });
  const offered = () => menu.options.value.map((option) => option.label);
  return { menu, choose, offered };
}

describe('useTemplateMenu', () => {
  it('on a tablet «⋮» offers the templates and saving as one; on a desktop, where the bar has them, only saving', async () => {
    const tablet = await setup();
    expect(tablet.menu.offersMore.value).toBe(true);
    tablet.menu.present('more');
    expect(tablet.offered()).toEqual(['Renovations', 'Weddings', 'Save as template']);
    const desktop = await setup({ desktop: true });
    desktop.menu.present('more');
    expect(desktop.offered()).toEqual(['Save as template']);
    desktop.menu.present('choose');
    expect(desktop.offered()).toEqual(['Renovations', 'Weddings']);
  });

  it('whoever does not keep the templates finds no «⋮» on a desktop, nor without templates', async () => {
    expect((await setup({ desktop: true, keep: false })).menu.offersMore.value).toBe(false);
    expect((await setup({ keep: false, choose: false })).menu.offersMore.value).toBe(false);
    const tablet = await setup({ keep: false });
    expect(tablet.menu.offersMore.value).toBe(true);
    tablet.menu.present('more');
    expect(tablet.offered()).toEqual(['Renovations', 'Weddings']);
  });

  it('without templates to choose «⋮» only saves one', async () => {
    const s = await setup({ choose: false });
    s.menu.present('more');
    expect(s.offered()).toEqual(['Save as template']);
  });

  it('opens beside what was pressed, and a pick chooses a template or opens the window', async () => {
    const s = await setup();
    const tap = new Event('click');
    s.menu.present('more', tap);
    expect([s.menu.open.value, s.menu.anchor.value]).toEqual([true, tap]);
    s.menu.pick('t2');
    expect(s.choose).toHaveBeenCalledWith('t2');
    expect(s.menu.keeping.value).toBe(false);
    s.menu.pick('keep');
    expect([s.menu.keeping.value, s.choose.mock.calls.length]).toEqual([true, 1]);
  });
});
