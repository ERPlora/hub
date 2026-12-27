import { ApiError } from '@erplora/ui/sdk';

import type { Translate } from '../../../../base/frontend/lib/translate';

/** What the notice of an action says: why it could not be done, or, when its answer was lost, its own sentence that says
 *  it could not be confirmed (`useAttempted`). */
export function actionFailed(t: Translate, failure: unknown): string {
  const reason = failure instanceof Error ? failure.message : String(failure);
  if (failure instanceof ApiError && failure.code === 'answer_lost') return reason;
  return t('reports.actionFailed', { reason });
}
