import { computed, type ComputedRef, onScopeDispose, ref, watch } from 'vue';

/** Whether `end` (ISO) has not come yet: false with none, and it turns false by itself when it comes on screen. */
export function useBefore(end: () => string | null | undefined, now: () => Date = () => new Date()): ComputedRef<boolean> {
  const clock = ref(now().getTime());
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(
    end,
    (moment) => {
      clearTimeout(timer);
      clock.value = now().getTime();
      const left = moment ? new Date(moment).getTime() - clock.value : 0;
      // A longer wait overflows setTimeout, which would then fire at once.
      if (left > 0 && left < 2 ** 31) timer = setTimeout(() => (clock.value = Date.now()), left);
    },
    { immediate: true },
  );
  onScopeDispose(() => clearTimeout(timer));
  return computed(() => {
    const moment = end();
    return !!moment && new Date(moment).getTime() > clock.value;
  });
}
