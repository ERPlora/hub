// `useLeaveGuard(dirty)`: leaving the editor with unsaved changes asks first (WORKBOOK FLOW-F14), by the bar's Back
// (the page passes `mayLeave` as its `before-back`) or any other way out of the route (`onBeforeRouteLeave`).
import { useConfirm } from '@erplora/ui/components';
import { inject, type Ref } from 'vue';
import { matchedRouteKey, onBeforeRouteLeave } from 'vue-router';

import { useT } from './useT';

export function useLeaveGuard(dirty: Readonly<Ref<boolean>>) {
  const t = useT();
  const { confirm } = useConfirm();
  /** Back asked and the person chose to leave: the navigation it starts goes without asking twice. */
  let leaving = false;

  async function ask(): Promise<boolean> {
    if (!dirty.value) return true;
    return confirm({
      title: t('flow.editor.leaveTitle'),
      message: t('flow.editor.leaveMessage'),
      tone: 'warning',
      confirmLabel: t('flow.editor.leaveYes'),
      cancelLabel: t('flow.editor.leaveNo'),
    });
  }

  async function mayLeave(): Promise<boolean> {
    leaving = await ask();
    return leaving;
  }

  function onLeave(): boolean | Promise<boolean> {
    const asked = leaving;
    leaving = false;
    return asked || ask();
  }

  // Only inside a route (a page under the router's outlet, which Ionic's provides too).
  if (inject(matchedRouteKey, null)?.value) onBeforeRouteLeave(onLeave);

  return { mayLeave };
}
