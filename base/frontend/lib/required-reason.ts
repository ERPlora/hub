import { computed, type Ref, shallowRef, watch } from 'vue';

import { judged } from './judged';

/** The window that asks for it, and the command it runs with it. */
interface Asking {
  open: Ref<boolean>;
  command: { error: { value: unknown } };
}

/** The reason a window asks for before it goes ahead (void a sale, rectify an invoice). Pressed without one, its
 *  judgement says `required` under the field named `reason`, as the server would; a change of the reason takes it away,
 *  and the next press judges again. Each opening of `asking`'s window starts with no reason and no refusal. */
export function useRequiredReason(required: () => string, asking?: Asking) {
  const reason = shallowRef('');
  const missing = shallowRef(false);
  watch(reason, () => (missing.value = false));
  const judgement = computed(() => judged({ reason: missing.value ? required() : undefined }));

  /** The reason typed, trimmed; without one, nothing, and the judgement says so. */
  function take(): string | null {
    const text = reason.value.trim();
    missing.value = !text;
    return text || null;
  }

  function reset(): void {
    reason.value = '';
    missing.value = false;
  }

  if (asking) {
    watch(
      asking.open,
      (now) => {
        if (!now) return;
        reset();
        asking.command.error.value = null;
      },
      { immediate: true },
    );
  }

  return { reason, judgement, take };
}
