// An automation saved for the first time is opened again on its own address (`/flow/automations/<id>`),
// a new page: the mark left here says it was just saved, so that page opens saying «Saved.» (FLOW-F09), with
// what was typed while it was being saved and, when it could not be turned on, why. Read once: neither the
// address nor a reload carry it.
import type { FlowDocument } from './document';

/** The automation as it is on screen, when it changed since it was sent; `null` when it did not. */
export type Written = () => FlowDocument | null;

const marked = new Map<string, { written: Written; failed: string }>();

export function markSaved(id: string, written: Written, failed: string): void {
  marked.set(id, { written, failed });
}

/** What was left for `id` when it was just saved, forgetting it; `null` when it was not. */
export function takeSaved(id: string): { written: FlowDocument | null; failed: string } | null {
  const left = marked.get(id);
  marked.delete(id);
  return left ? { written: left.written(), failed: left.failed } : null;
}
