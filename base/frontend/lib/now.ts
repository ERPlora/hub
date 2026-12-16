import { onScopeDispose, type Ref, shallowRef } from 'vue';

/** The time as a ref that moves on by itself every `intervalMs` and stops with the component that uses it. */
export function useNow(intervalMs: number): Readonly<Ref<Date>> {
  const now = shallowRef(new Date());
  const timer = setInterval(() => {
    now.value = new Date();
  }, intervalMs);
  onScopeDispose(() => clearInterval(timer));
  return now;
}
