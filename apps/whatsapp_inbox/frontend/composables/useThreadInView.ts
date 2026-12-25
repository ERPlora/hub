// On a phone the thread sits under the conversation's card and buttons, its end below the screen: as it opens, the page
// goes down just enough to show it, and again while its box grows with what loads. From the first touch, wheel or key,
// the page is the person's.
import { onBeforeUnmount, onMounted, type Ref } from 'vue';

import { keptInView } from '../../../../base/frontend/lib/kept-in-view';

export function useThreadInView(box: Readonly<Ref<HTMLElement | null>>, filled: () => boolean): void {
  let stop: (() => void) | undefined;

  onMounted(() => {
    if (!box.value) return;
    stop = keptInView(box.value, () => {
      if (filled()) box.value?.scrollIntoView({ block: 'nearest' });
    });
  });
  onBeforeUnmount(() => stop?.());
}
