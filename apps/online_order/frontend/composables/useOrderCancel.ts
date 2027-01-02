// The customer cancelling, from «Your orders», a table's order nobody has decided yet (ONLINE_ORDER-F19): it asks first,
// and once cancelled what the order had goes back to the basket. One at a time; a refusal is said in the server's
// words, and one that never reached the restaurant says there is no connection.
import { useConfirm } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';
import { ref } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { BasketLine } from '../lib/basket';
import type { PublicOrderOut } from '../../../../frontend/generated/operation-types/online_order';

export function useOrderCancel(cancel: (id: string) => Promise<BasketLine[]>, restore: (lines: BasketLine[]) => void) {
  const { t } = useBaseI18n();
  const { confirm } = useConfirm();
  /** The order being cancelled, by its id. */
  const pending = ref<string | null>(null);
  const failure = ref<string | null>(null);

  async function ask(order: PublicOrderOut): Promise<void> {
    if (pending.value) return;
    failure.value = null;
    const yes = await confirm({
      title: t('online_order.sent.cancelTitle'),
      message: t('online_order.sent.cancelMessage'),
      tone: 'danger',
      confirmLabel: t('online_order.sent.cancel'),
      cancelLabel: t('online_order.sent.keep'),
    });
    if (!yes) return;
    pending.value = order.id;
    try {
      restore(await cancel(order.id));
    } catch (error) {
      failure.value = error instanceof ApiError && error.status > 0 ? error.message : t('online_order.sent.cancelOffline');
    } finally {
      pending.value = null;
    }
  }

  return { pending, failure, ask };
}
