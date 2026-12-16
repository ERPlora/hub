// What opened a part of the page (a row, a button) gets the focus back when that part closes, as a window gives it back
// to the button that opened it; if it is gone by then, the focus stays where it is.
import { nextTick, watch } from 'vue';

export function useOpenerFocus(open: () => boolean) {
  let opener: HTMLElement | null = null;

  /** The element with the focus now: what is opening something. */
  const focused = (): Element | null => document.activeElement;

  /** Something opened: `by` opened it (by default, the element with the focus now). */
  function remember(by: Element | null = focused()): void {
    opener = by instanceof HTMLElement && by !== document.body ? by : null;
  }

  watch(
    open,
    async (now) => {
      if (now || !opener) return;
      const back = opener;
      opener = null;
      await nextTick();
      if (back.isConnected) back.focus();
    },
    { flush: 'post' },
  );

  return { focused, remember };
}
