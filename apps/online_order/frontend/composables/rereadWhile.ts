// A public page has no session to open a live stream with: what it waits for (an order the restaurant has not decided, a
// payment the bank has not confirmed) it reads again every few seconds, and when the tab comes back.
import { onScopeDispose, type Ref, watch } from 'vue';

export const REREAD_MS = 10_000;

/** Runs `read` every `REREAD_MS`, and when the tab comes back, while `waiting` holds; until its scope ends. */
export function rereadWhile(waiting: Readonly<Ref<boolean>>, read: () => void): void {
  let timer: ReturnType<typeof setInterval> | undefined;
  watch(waiting, (on) => {
    clearInterval(timer);
    timer = on ? setInterval(read, REREAD_MS) : undefined;
  });
  const onVisible = (): void => {
    if (document.visibilityState === 'visible' && waiting.value) read();
  };
  document.addEventListener('visibilitychange', onVisible);
  onScopeDispose(() => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  });
}
