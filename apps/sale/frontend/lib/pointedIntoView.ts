import { nextTick } from 'vue';

/** Brings into view what a choosing sheet of the till rings (`data-pointed`) once its button has marked it: on a short
 *  window, a tablet held sideways, it may sit below the fold, and the tap would seem to do nothing. */
export async function bringPointedIntoView(root: HTMLElement | null): Promise<void> {
  await nextTick();
  root?.querySelector('[data-pointed]')?.scrollIntoView({ block: 'nearest' });
}
