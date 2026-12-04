// How many accounts the business has connected (Settings' list), asked only while `needed` says so: the inbox of
// whoever configures needs it when it shows no account, to say whether there is none or none they see.
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, type ComputedRef, type EffectScope, effectScope, onScopeDispose, shallowRef, watch } from 'vue';

export function useConnectedCount(needed: () => boolean): ComputedRef<number | undefined> {
  const client = useLiveClient();
  const rows = shallowRef<ComputedRef<number | undefined> | null>(null);
  let scope: EffectScope | null = null;

  watch(
    needed,
    (now) => {
      if (now && !scope) {
        scope = effectScope();
        rows.value = scope.run(() => {
          const { data } = useLive('email_inbox.account.list', { settings: true }, { client });
          return computed(() => data.value?.rows.length);
        })!;
      } else if (!now && scope) {
        scope.stop();
        scope = null;
        rows.value = null;
      }
    },
    { immediate: true },
  );
  onScopeDispose(() => scope?.stop());

  return computed(() => rows.value?.value);
}
