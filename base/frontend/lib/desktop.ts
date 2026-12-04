// Whether the window is a desk's (Ionic's `xl`), where the bar has room for a name; a tablet, lying down too, is
// narrower.
import { onBeforeUnmount, ref, type Ref } from 'vue';

export const DESKTOP_QUERY = '(min-width: 1200px)';

/** Whether the window is a desk's, following it while the component is mounted; false without `matchMedia`. */
export function useDesktop(): Ref<boolean> {
  const matches = ref(false);
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP_QUERY) : undefined;
  if (!media) return matches;
  matches.value = media.matches;
  const onChange = (event: { matches: boolean }) => (matches.value = event.matches);
  media.addEventListener('change', onChange);
  onBeforeUnmount(() => media.removeEventListener('change', onChange));
  return matches;
}
