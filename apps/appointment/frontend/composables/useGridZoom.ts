// The size of «By professional · Day», as the zoom of the salon agendas (Phorest's zoom in and out, Altegio's calendar
// size): from «more hours» to «more of each appointment». The device keeps the last one, as the kitchen display keeps
// its station: a front-desk tablet and a phone want different sizes.
import { computed, readonly, ref } from 'vue';

/** Pixels a minute takes down the grid: 60, 120, 180 or 240 px an hour. */
export const ZOOM_LEVELS: readonly number[] = [1, 2, 3, 4];
/** 120 px an hour, as the market's agendas: half an hour holds three lines, the customer and the service. */
export const DEFAULT_ZOOM = 2;
export const ZOOM_KEY = 'appointment.agenda.zoom';

type ZoomStorage = Pick<Storage, 'getItem' | 'setItem'>;

function remembered(storage: ZoomStorage | undefined): number {
  try {
    const kept = Number(storage?.getItem(ZOOM_KEY) ?? '');
    return ZOOM_LEVELS.includes(kept) ? kept : DEFAULT_ZOOM;
  } catch {
    return DEFAULT_ZOOM;
  }
}

function remember(storage: ZoomStorage | undefined, level: number): void {
  try {
    storage?.setItem(ZOOM_KEY, String(level));
  } catch {
    // A browser that keeps nothing (private mode): the agenda opens at its usual size next time.
  }
}

export function useGridZoom(storage: ZoomStorage | undefined = globalThis.localStorage) {
  const pxPerMinute = ref(remembered(storage));
  const index = computed(() => ZOOM_LEVELS.indexOf(pxPerMinute.value));

  function step(by: number): void {
    const next = ZOOM_LEVELS[index.value + by];
    if (next === undefined) return;
    pxPerMinute.value = next;
    remember(storage, next);
  }

  return {
    pxPerMinute: readonly(pxPerMinute),
    canZoomIn: computed(() => index.value < ZOOM_LEVELS.length - 1),
    canZoomOut: computed(() => index.value > 0),
    zoomIn: () => step(1),
    zoomOut: () => step(-1),
  };
}
