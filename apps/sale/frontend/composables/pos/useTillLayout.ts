// The till's layout: as on a phone (the catalogue alone, the check a drawer behind the cart button) in a window as
// narrow or as low as a phone's, and wherever the till itself is narrower than the catalogue and the check need.
import { computed, onBeforeUnmount, onMounted, type Ref, shallowRef, watch } from 'vue';

const PHONE = '(max-width: 820px), (max-height: 500px)';
/** The till's own width under which the catalogue and the check no longer fit side by side (the docked assistant
 *  takes up to 420px of a tablet). Without it, the narrowest two-column till is a 992px
 *  window with the side menu, about 720px. */
const NARROW_TILL = 700;
/** Fields that bring up the on-screen keyboard when focused. */
const TEXT_FIELD = [
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  'input:not([type])',
  ...['text', 'search', 'email', 'tel', 'url', 'number', 'password'].map((type) => `input[type="${type}"]`),
].join(', ');

const typing = () => !!document.activeElement?.matches(TEXT_FIELD);

/** `box`: the till's frame, whose own width is followed. */
export function useTillLayout(box: Readonly<Ref<HTMLElement | null>>) {
  const phoneWindow = shallowRef(false);
  const narrowTill = shallowRef(false);
  const phone = computed(() => phoneWindow.value || narrowTill.value);
  let media: MediaQueryList | undefined;
  let width = 0;
  // A tablet's on-screen keyboard (Android's app resizes the window for it) lowers the window under a text field and
  // leaves its width: that is not a phone on its side, and switching would hide the check and close the keyboard.
  const onWindow = () => {
    const matches = !!media?.matches;
    const keyboard = matches && window.innerWidth === width && typing();
    width = window.innerWidth;
    if (!keyboard) phoneWindow.value = matches;
  };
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
    onWindow();
    media?.addEventListener('change', onWindow);
    window.addEventListener('resize', onWindow);
  });
  onBeforeUnmount(() => {
    media?.removeEventListener('change', onWindow);
    window.removeEventListener('resize', onWindow);
    resize?.disconnect();
  });

  return { phone };
}
