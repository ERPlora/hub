// `useLeaveGuard(dirty)`: leaving the editor with unsaved changes asks first (WORKBOOK FLOW-F14), by the bar's Back
// (the page passes `mayLeave` as its `before-back`) or any other way out of the route.
import type { Ref } from 'vue';

import { useLeaveGuard as usePageLeaveGuard } from '../../../../base/frontend/lib/leave-guard';
import { useT } from './useT';

export function useLeaveGuard(dirty: Readonly<Ref<boolean>>) {
  const t = useT();
  return usePageLeaveGuard(dirty, () => ({
    title: t('flow.editor.leaveTitle'),
    message: t('flow.editor.leaveMessage'),
    confirmLabel: t('flow.editor.leaveYes'),
    cancelLabel: t('flow.editor.leaveNo'),
  }));
}
