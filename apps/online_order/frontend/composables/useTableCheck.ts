// The table's check as its page reads it (ONLINE_ORDER-F06), whoever rang up what it has, through base's public door.
// A public page has no live stream: the check is read again every few seconds without saying so, and what it shows
// stays while it cannot be read. `load` reads it saying so, for «Your check» and «Retry».
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import type { TableCheckOut } from '../../../../frontend/generated/operation-types/online_order';
import { rereadWhile } from './rereadWhile';

export function useTableCheck(api: ApiClient, code: string) {
  const check = ref<TableCheckOut | null>(null);
  const loading = ref(false);
  const failed = ref(false);
  /** Reading the check again on its own failed: what it shows may be behind. */
  const stale = ref(false);
  const shown = computed(() => (check.value?.lines.length ? check.value : null));
  const offered = computed(() => (check.value?.payable ? check.value : null));

  async function read(): Promise<void> {
    try {
      check.value = await api.call('online_order.public.check', { code });
      stale.value = false;
    } catch (error) {
      // A QR that no longer opens the table is the menu's to say, and leaves no check to read.
      if (!(error instanceof ApiError && error.code === 'online_order.qr_not_active')) throw error;
      check.value = null;
    }
  }

  async function load(): Promise<void> {
    loading.value = true;
    failed.value = false;
    try {
      await read();
    } catch {
      failed.value = true;
    } finally {
      loading.value = false;
    }
  }

  async function reread(): Promise<void> {
    try {
      await read();
    } catch {
      stale.value = true;
    }
  }

  rereadWhile(
    computed(() => check.value !== null),
    () => void reread(),
  );
  void load();
  return { check, shown, offered, loading, failed, stale, load, reread };
}
