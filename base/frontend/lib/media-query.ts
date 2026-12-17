// Whether a media query matches, followed while the component or the effect scope that asked for it lives.
import { onScopeDispose, ref, type Ref } from 'vue';

type MediaListener = (event: { matches: boolean }) => void;

/** `window.matchMedia`, or what a test passes in its place. */
export type MatchMedia = (query: string) => {
  matches: boolean;
  addEventListener(type: 'change', listener: MediaListener): void;
  removeEventListener(type: 'change', listener: MediaListener): void;
};

function browserMatchMedia(): MatchMedia | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : undefined;
}

/** Whether `query` matches now, and later while the caller lives; false without `matchMedia`. */
export function useMediaQuery(query: string, matchMedia: MatchMedia | undefined = browserMatchMedia()): Ref<boolean> {
  const matches = ref(false);
  const media = matchMedia?.(query);
  if (!media) return matches;
  matches.value = media.matches;
  const onChange: MediaListener = (event) => (matches.value = event.matches);
  media.addEventListener('change', onChange);
  onScopeDispose(() => media.removeEventListener('change', onChange));
  return matches;
}
