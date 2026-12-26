// The chat page back at its top once an iPhone's keyboard closes. Safari on iOS lays the keyboard over the page and moves
// the page down to show the box, then leaves it there, with the conversation past the top of the screen. Chrome on Android
// shrinks the page instead (its viewport's `interactive-widget`), so there the two heights never part.
import { onBeforeUnmount, onMounted } from 'vue';

/** Less than this is the browser's own bars, never a keyboard. */
const KEYBOARD_MIN_PX = 150;

export function useTopAfterKeyboard(): void {
  const view = window.visualViewport;
  let up = false;

  function follow(): void {
    if (!view) return;
    const wasUp = up;
    up = document.documentElement.clientHeight - view.height * view.scale > KEYBOARD_MIN_PX;
    // At once: Bootstrap makes the page's own scrolling smooth.
    if (wasUp && !up) window.scrollTo({ top: 0, behavior: 'instant' });
  }

  onMounted(() => view?.addEventListener('resize', follow));
  onBeforeUnmount(() => view?.removeEventListener('resize', follow));
}
