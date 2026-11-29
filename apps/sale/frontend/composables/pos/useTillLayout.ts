// The till's layout: as on a phone (the catalogue alone, the check a drawer behind the cart button) in a window as
// narrow or as low as a phone's, and wherever the till itself is narrower than the catalogue and the check need.
import { computed, onBeforeUnmount, onMounted, type Ref, shallowRef, watch } from 'vue';

const PHONE = '(max-width: 820px), (max-height: 500px)';
/** The till's own width under which the catalogue and the check no longer fit side by side (the docked assistant
 *  takes up to 420px of a tablet). Without it, the narrowest two-column till is a 992px
 *  window with the side menu, about 720px. */
const NARROW_TILL = 700;

/** `box`: the till's frame, whose own width is followed. */
export function useTillLayout(box: Readonly<Ref<HTMLElement | null>>) {
  const phoneWindow = shallowRef(false);
  const narrowTill = shallowRef(false);
  const phone = computed(() => phoneWindow.value || narrowTill.value);
  let media: MediaQueryList | undefined;
  const onMedia = () => (phoneWindow.value = !!media?.matches);
  const resize =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver((entries) => {
          const width = entries.at(-1)?.contentRect.width;
          if (width) narrowTill.value = width < NARROW_TILL;
        });
  watch(box, (frame) => {
    resize?.disconnect();
    if (frame) resize?.observe(frame);
  });

  onMounted(() => {
    media = typeof window.matchMedia === 'function' ? window.matchMedia(PHONE) : undefined;
    onMedia();
    media?.addEventListener('change', onMedia);
  });
  onBeforeUnmount(() => {
    media?.removeEventListener('change', onMedia);
    resize?.disconnect();
  });

  return { phone };
}
