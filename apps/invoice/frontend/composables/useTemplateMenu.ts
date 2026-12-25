// The menus of a sheet's template (INVOICE-F39): the list of templates, opened by the bar's button on a desktop and by the
// bar's «⋮» where it folds its actions, and the sheet's own «⋮» of a desktop and a tablet, which also has that list where the bar has no
// button for it, with «Save as template» for whoever keeps them, which opens the window.
import { computed, shallowRef } from 'vue';

import { useDesktop } from '../../../../base/frontend/lib/desktop';
import type { SheetMenuOption } from '../components/SheetMenu.vue';
import type { SheetTemplates } from './useSheetTemplates';
import { useT } from './useT';

export const KEEP_OPTION = 'keep';
export type TemplateMenuKind = 'choose' | 'more';

export function useTemplateMenu(templates: SheetTemplates) {
  const t = useT();
  const desktop = useDesktop();
  const open = shallowRef(false);
  const kind = shallowRef<TemplateMenuKind>('choose');
  const anchor = shallowRef<Event>();
  /** Opened from a row of the bar's «⋮», gone by then: it comes up from the bottom. */
  const raised = shallowRef(false);
  /** The window that saves the sheet as a template is open. */
  const keeping = shallowRef(false);

  const listed = computed(() => (templates.canChoose.value ? templates.choices.value : []));
  const keep = computed<SheetMenuOption[]>(() => (templates.canKeep ? [{ id: KEEP_OPTION, label: t('invoice.templates.keep'), icon: 'lucide:save' }] : []));
  const more = computed(() => [...(desktop.value ? [] : listed.value), ...keep.value]);
  const options = computed(() => (kind.value === 'choose' ? listed.value : more.value));
  const offersMore = computed(() => more.value.length > 0);
  const title = computed(() => t(kind.value === 'choose' ? 'invoice.templates.title' : 'invoice.sheet.menu.sheet'));

  function present(which: TemplateMenuKind, event?: Event): void {
    kind.value = which;
    anchor.value = event;
    raised.value = !event;
    open.value = true;
  }

  function pick(id: string): void {
    if (id === KEEP_OPTION) keeping.value = true;
    else void templates.choose(id);
  }

  return { open, kind, anchor, raised, keeping, options, offersMore, title, present, pick };
}

export type TemplateMenu = ReturnType<typeof useTemplateMenu>;
