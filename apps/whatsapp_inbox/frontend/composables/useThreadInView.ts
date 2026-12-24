// On a phone the thread sits under the conversation's card and buttons, its end below the screen: as it opens, the page
// goes down just enough to show it, and again while its box grows with what loads. From the first touch, wheel or key,
// the page is the person's.
import { onBeforeUnmount, onMounted, type Ref } from 'vue';

const ACTS = ['pointerdown', 'wheel', 'keydown'] as const;

export function useThreadInView(box: Readonly<Ref<HTMLElement | null>>, filled: () => boolean): void {
  let observer: ResizeObserver | null = null;

  function stop(): void {
    observer?.disconnect();
    observer = null;
    for (const act of ACTS) window.removeEventListener(act, stop, { capture: true });
  }

  onMounted(() => {
    observer = new ResizeObserver(() => {
      if (filled()) box.value?.scrollIntoView({ block: 'nearest' });
    });
    if (box.value) observer.observe(box.value);
    for (const act of ACTS) window.addEventListener(act, stop, { capture: true, passive: true });
  });
  onBeforeUnmount(stop);
}
