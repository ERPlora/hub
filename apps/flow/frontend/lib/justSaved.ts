// An automation saved for the first time is opened again on its own address (`/flow/automations/<id>`),
// a new page: the mark left here says it was just saved, so that page opens saying «Saved.» (FLOW-F09), with
// what was typed while it was being saved. Read once: neither the address nor a reload carry it.
import type { FlowDocument } from './document';

/** The automation as it is on screen, when it changed since it was sent; `null` when it did not. */
export type Written = () => FlowDocument | null;

const marked = new Map<string, Written>();

export function markSaved(id: string, written: Written): void {
  marked.set(id, written);
}

/** What was left for `id` when it was just saved, forgetting it; `null` when it was not. */
export function takeSaved(id: string): { written: FlowDocument | null } | null {
  const written = marked.get(id);
  marked.delete(id);
  return written ? { written: written() } : null;
}
