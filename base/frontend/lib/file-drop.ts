// Files dragged from the computer and dropped on a page to upload them, as in Google Drive: the whole page takes them,
// and the app's menu beside it keeps the browser from opening a file dropped there.
import { type MaybeRefOrGetter, onBeforeUnmount, onMounted, type Ref, shallowRef, toValue } from 'vue';

export interface FileDropOptions {
  /** Whether the person may upload here; when not, the page leaves drags alone. */
  enabled: MaybeRefOrGetter<boolean>;
  onFiles: (files: File[]) => void;
}

const DRAG_EVENTS = ['dragenter', 'dragover', 'dragleave', 'drop'] as const;

const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

/** The innermost element under the pointer, inside Ionic's shadow DOM too. */
const origin = (event: DragEvent): EventTarget | null => event.composedPath()[0] ?? event.target;

/**
 * Takes files dropped anywhere on the Ionic page (`.ion-page`) that holds `anchor`, while that page is on screen.
 * `dropping` says whether files are being dragged over the page; `zone` is the page, to lay the notice over it.
 */
export function useFileDrop(anchor: Readonly<Ref<HTMLElement | null>>, options: FileDropOptions) {
  const dropping = shallowRef(false);
  const zone = shallowRef<HTMLElement | null>(null);
  // Chrome fires `dragenter` on the element entered before `dragleave` on the one left: a `dragleave` from the
  // element last entered means the files left the window, or the drag was let go.
  let entered: EventTarget | null = null;

  const takes = (event: DragEvent): boolean =>
    toValue(options.enabled) && carriesFiles(event) && zone.value !== null && !zone.value.closest('.ion-page-hidden');
  const inside = (event: DragEvent): boolean => zone.value !== null && event.composedPath().includes(zone.value);

  function settle(): void {
    entered = null;
    dropping.value = false;
  }

  function handle(event: DragEvent): void {
    if (event.type === 'dragleave') {
      if (origin(event) === entered) settle();
      return;
    }
    if (!takes(event)) return;
    event.preventDefault();
    if (event.type === 'drop') {
      settle();
      if (inside(event)) options.onFiles(Array.from(event.dataTransfer?.files ?? []));
      return;
    }
    if (event.type === 'dragenter') entered = origin(event);
    dropping.value = inside(event);
    if (event.dataTransfer) event.dataTransfer.dropEffect = dropping.value ? 'copy' : 'none';
  }

  onMounted(() => {
    zone.value = anchor.value?.closest<HTMLElement>('.ion-page') ?? anchor.value;
    for (const type of DRAG_EVENTS) window.addEventListener(type, handle);
  });
  onBeforeUnmount(() => {
    for (const type of DRAG_EVENTS) window.removeEventListener(type, handle);
  });

  return { dropping, zone };
}
