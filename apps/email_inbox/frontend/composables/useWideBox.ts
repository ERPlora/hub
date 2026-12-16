// Whether a box of the page is at least `min` px wide, by its own width and not the window's: beside the docked
// assistant a desk's page is narrower than its window.
import { onScopeDispose, type Ref, shallowRef, watch } from 'vue';

export function useWideBox(box: Readonly<Ref<HTMLElement | null>>, min: number): Readonly<Ref<boolean>> {
  const wide = shallowRef(false);
  const measure = (element: Element) => {
    // A page Ionic keeps hidden under the next one measures 0: it stays as it was.
    const width = element.clientWidth;
    if (width > 0) wide.value = width >= min;
  };
  const sizes =
    typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver((entries) => entries.forEach((entry) => measure(entry.target)));
  watch(
    box,
    (element) => {
      sizes?.disconnect();
      if (!element) return;
      measure(element);
      sizes?.observe(element);
    },
    { immediate: true },
  );
  onScopeDispose(() => sizes?.disconnect());
  return wide;
}
