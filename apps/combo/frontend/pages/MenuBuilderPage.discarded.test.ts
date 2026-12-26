// The menu's builder left with a course or a choice half written: Ionic keeps the page mounted under the screen opened
// over it and shows it again when the same menu is opened, so what leaving discarded goes once the page is out of sight.
// Another menu opened over this one asks nothing, and what was written stays for coming back to it.
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { MENU_VIEW } from '../__tests__/menu-view';
import { click, ionValue, mountCombo, settle } from '../__tests__/mount-combo';
import MenuBuilderPage from './MenuBuilderPage.vue';

type Field = Element & { value?: unknown };

async function openBuilder() {
  const m = await mountCombo(MenuBuilderPage, { path: '/combo/menus/m1', props: { id: 'm1' } });
  await m.live();
  await m.result('combo.combo.get', MENU_VIEW);
  const value = (testid: string) => (m.inDoc(testid) as Field | null)?.value;
  const holds = () => unsavedOn(m.wrapper.findComponent(AppPage).element);
  return { ...m, value, holds };
}

describe('MenuBuilderPage: leaving with a course or a choice not saved', () => {
  itReleasesOnLeave(async () => {
    const s = await openBuilder();
    return { ...s, change: () => ionValue(s.inDoc('combo-course-form-name'), 'Desserts', 'ionInput'), shown: () => s.value('combo-course-form-name') };
  }, 'a course discarded on the way out is gone when the menu is opened again');

  itReleasesOnLeave(async () => {
    const s = await openBuilder();
    const change = async () => {
      await click(s.inDoc('combo-course-g2-edit'));
      await ionValue(s.inDoc('combo-course-form-name'), 'Second courses', 'ionInput');
    };
    // «Add a course», as the builder opens.
    return { ...s, change, shown: () => [s.inDoc('combo-course-form-title')?.textContent?.trim(), s.value('combo-course-form-name')] };
  }, 'the edit of a course discarded on the way out is gone: the menu opens again to add a course');

  itReleasesOnLeave(async () => {
    const s = await openBuilder();
    return { ...s, change: () => ionValue(s.inDoc('combo-course-g2-delta'), '1,50', 'ionInput'), shown: () => s.value('combo-course-g2-delta') };
  }, 'a supplement discarded on the way out is gone when the menu is opened again');

  it('a course not saved stays when another menu is opened over this one and the person comes back', async () => {
    const s = await openBuilder();
    await ionValue(s.inDoc('combo-course-form-name'), 'Desserts', 'ionInput');
    await s.router.push('/combo/menus/m2');
    pageLeft(s.wrapper);
    await s.router.push('/combo/menus/m1');
    pageEnters(s.wrapper);
    await settle();
    expect([s.value('combo-course-form-name'), s.holds()]).toEqual(['Desserts', true]);
  });
});
