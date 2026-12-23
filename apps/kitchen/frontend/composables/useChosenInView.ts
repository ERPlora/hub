// `useChosenInView(row, options)`: keeps the chosen button of a scrollable `ion-segment` on view when its buttons
// arrive after it. Ionic centres the chosen one as it loads and on every change, but it measures buttons that have
// just arrived before they are painted, with no width, and the row stays at its start.
import { onScopeDispose, type Ref, watch } from 'vue';

type Segment = HTMLElement & { value?: unknown };

/** `options`: what the buttons are, to follow them again when they change. A finger's slide stays where it leaves the
 *  row while neither the buttons nor the width change. */
export function useChosenInView(row: Readonly<Ref<HTMLElement | null>>, options: Readonly<Ref<readonly string[]>>): void {
  let sizes: ResizeObserver | null = null;

  function reveal(segment: Segment, buttons: Segment[]): void {
    const chosen = buttons.find((button) => button.value === segment.value);
    if (!chosen?.offsetWidth) return;
    // The row's own scroll: `scrollIntoView` would also move the page around it.
    segment.scrollLeft = chosen.offsetLeft - (segment.clientWidth - chosen.offsetWidth) / 2;
  }

  watch(
    [row, () => options.value.join()],
    ([segment]) => {
      sizes?.disconnect();
      if (!segment) return;
      const buttons = Array.from(segment.querySelectorAll<Segment>('ion-segment-button'));
      sizes = new ResizeObserver(() => reveal(segment, buttons));
      for (const box of [segment, ...buttons]) sizes.observe(box);
    },
    { flush: 'post' },
  );
  onScopeDispose(() => sizes?.disconnect());
}
