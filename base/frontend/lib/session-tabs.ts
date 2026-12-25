// The tabs of one browser share the session of the hub. When somebody else enters in one of them («Switch user», or
// signing out and in again), the others still show whoever left and the live stream no longer takes their changes, so
// each loads again as whoever is in now.
import { leaveWithoutAsking } from '@erplora/ui/shell';

import type { ShellAccess } from './access';
import { readJsonBlock } from './embedded';

const SESSION_KEY = 'erplora.base.session';

export interface OtherTabsOptions {
  reload?: () => void;
  /** The storage the tabs of this browser share; its `localStorage` unless told. */
  shared?: Storage;
}

/** Tells the other tabs which session this page was opened with and reloads the page, once, when another tab opens
 *  with a different one. A page without a session does neither. Returns the function that stops listening. */
export function followOtherTabs(doc: Document, { reload = () => window.location.reload(), shared }: OtherTabsOptions = {}): () => void {
  const mine = readJsonBlock<{ access?: ShellAccess }>('hub-home', doc)?.access?.session;
  if (!mine) return () => undefined;
  const check = (): void => {
    if (sessionIn(shared) === mine) return;
    stop();
    // What is unsaved here is of whoever left: the browser's question would keep their screen on view.
    leaveWithoutAsking();
    reload();
  };
  // `storage` reaches a tab in the background too; one the browser had frozen hears nothing until it is shown again.
  const stop = (): void => {
    window.removeEventListener('storage', check);
    window.removeEventListener('pageshow', check);
    document.removeEventListener('visibilitychange', check);
  };
  if (!leaveSession(shared, mine)) return () => undefined;
  window.addEventListener('storage', check);
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', check);
  return stop;
}

function sessionIn(shared: Storage | undefined): string | null {
  return (shared ?? localStorage).getItem(SESSION_KEY);
}

// A browser that blocks its storage (site data turned off) throws on reaching it: its tabs cannot tell each other.
function leaveSession(shared: Storage | undefined, session: string): boolean {
  try {
    (shared ?? localStorage).setItem(SESSION_KEY, session);
    return true;
  } catch {
    return false;
  }
}
