// «Save» at the end of a long page, pressed with something missing further up: without this nothing seems to happen.
// A window of the hub does it by itself (FormModal).
import { nextTick } from 'vue';

/** Brings the first thing `root` marks into view: a field, or a phrase written apart (`data-missing`). */
export async function bringMarkedIntoView(root: Element | null | undefined): Promise<void> {
  await nextTick();
  root?.querySelector('.ion-invalid, [data-missing]')?.scrollIntoView({ block: 'nearest' });
}
