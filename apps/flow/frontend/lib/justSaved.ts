// An automation saved for the first time is opened again on its own address (`/flow/automations/<id>`),
// a new page: the mark left here says it was just saved, so that page opens saying «Saved.» (FLOW-F09), with
// what was typed while it was being saved, when it could not be turned on, why, and whether «Try it» was opened
// before (FLOW-F14). Read once: neither the address nor a reload carry it.
import type { FlowDocument } from './document';

/** The automation as it is on screen, when it changed since it was sent; `null` when it did not. */
export type Written = () => FlowDocument | null;

/** What the first save leaves for the automation's own page. */
export interface Left {
  written: Written;
  /** Why it could not be turned on, or `''`. */
  failed: string;
  /** «Try it» was opened before it was saved. */
  tested: boolean;
}

const marked = new Map<string, Left>();

export function markSaved(id: string, left: Left): void {
  marked.set(id, left);
}

/** What was left for `id` when it was just saved, forgetting it; `null` when it was not. */
export function takeSaved(id: string): (Omit<Left, 'written'> & { written: FlowDocument | null }) | null {
  const left = marked.get(id);
  marked.delete(id);
  return left ? { ...left, written: left.written() } : null;
}
