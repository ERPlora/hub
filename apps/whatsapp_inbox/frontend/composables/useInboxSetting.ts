// A yes or no of the inbox's settings (WHATSAPP_INBOX-F14, F40), read live and saved at once; a save that fails says so
// and puts it back.
import { useCommand, useLive } from '@erplora/ui/sdk';
import { computed, ref, watch } from 'vue';

import type { SettingsOut } from '../../../../frontend/generated/operation-types/whatsapp_inbox';

export function useInboxSetting(name: keyof SettingsOut) {
  const { data, error: loadError } = useLive('whatsapp_inbox.settings.get', {});
  const { run } = useCommand('whatsapp_inbox.settings.update');
  const on = ref(false);
  const failed = ref(false);
  watch(data, (saved) => (on.value = saved?.[name] ?? false), { immediate: true });

  async function save(value: boolean): Promise<void> {
    if (value === on.value) return;
    on.value = value;
    failed.value = false;
    try {
      await run({ [name]: value });
    } catch {
      failed.value = true;
      on.value = !value;
    }
  }

  return { on, ready: computed(() => data.value !== undefined), loadError, failed, save };
}
