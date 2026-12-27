// The chat's window on the published page: its frame gets the chat page's address as the visitor nears the button or a
// «Chat» link (the pointer over it, a finger on it or the keyboard's focus) or, at the latest, as the window opens
// (Bootstrap's `show.bs.modal`), so the chat is there when it opens and a visit that never goes near it loads neither
// its page nor reCAPTCHA. The page inside paints the window's one header, and its close button and Escape ask the
// window to close, which only this site's own frame may, also while it still opens. Until the page says it shows, the
// window keeps a close button of its own and the focus, where Escape closes it, so a page that never comes traps
// nobody; then the frame has the focus. The browser's Back closes the window too (`window-back.ts`).
import Modal from 'bootstrap/js/src/modal.js';

import { CLOSE_WINDOW, PAGE_SHOWN } from '../../../../base/frontend/lib/public-window';
import { backClosesWindow } from './window-back';

const NEAR = ['pointerenter', 'pointerdown', 'focus'] as const;

export interface ChatWindowDeps {
  hide: (dialog: HTMLElement) => void;
  win: Window;
}

const bootstrap: ChatWindowDeps = { hide: (dialog) => Modal.getOrCreateInstance(dialog).hide(), win: window };

export function readyChatWindow(doc: Document = document, deps: ChatWindowDeps = bootstrap): void {
  const dialog = doc.querySelector<HTMLElement>('[data-ep-chat-window]');
  const frame = dialog?.querySelector<HTMLIFrameElement>('iframe[data-src]');
  if (!dialog || !frame) return;
  const load = (): void => {
    if (!frame.hasAttribute('src')) frame.setAttribute('src', frame.dataset.src ?? '');
  };
  for (const opener of doc.querySelectorAll(`[data-bs-target="#${dialog.id}"]`)) {
    for (const type of NEAR) opener.addEventListener(type, load);
  }
  // Bootstrap ignores a close while the window still opens: one asked then closes it once it is open.
  let opening = false;
  dialog.addEventListener('show.bs.modal', () => {
    opening = true;
    load();
  });
  // An iPhone's keyboard, up in the window, moves the website under it and leaves it there.
  let place = 0;
  dialog.addEventListener('show.bs.modal', () => {
    place = deps.win.scrollY;
  });
  dialog.addEventListener('hidden.bs.modal', () => deps.win.scrollTo({ top: place, behavior: 'instant' }));
  const page = thePageInTheFrame(dialog, frame);
  dialog.addEventListener('shown.bs.modal', () => {
    opening = false;
    if (page.shows()) frame.focus();
  });
  const close = (): void => {
    if (opening) dialog.addEventListener('shown.bs.modal', () => deps.hide(dialog), { once: true });
    else deps.hide(dialog);
  };
  backClosesWindow(dialog, close, deps.win);
  deps.win.addEventListener('message', (event) => {
    const fromItsFrame = event.origin === deps.win.location.origin && event.source === frame.contentWindow;
    if (fromItsFrame && event.data === CLOSE_WINDOW) close();
    if (fromItsFrame && event.data === PAGE_SHOWN) page.shown();
  });
}

/** Whether the chat page shows in the frame. Until it says so, the window keeps its own close button and the focus
 *  (where Escape closes it); then the button goes and the open window gives the frame the focus. A load of the frame
 *  that brought no such page since the one before (a 503, no network) brings the button back. */
function thePageInTheFrame(dialog: HTMLElement, frame: HTMLIFrameElement) {
  const own = dialog.querySelector<HTMLElement>('[data-ep-chat-close]');
  let showing = false;
  let shownSinceLoad = false;
  frame.addEventListener('load', () => {
    if (!shownSinceLoad) {
      showing = false;
      if (own) own.hidden = false;
    }
    shownSinceLoad = false;
  });
  return {
    shows: () => showing,
    shown(): void {
      showing = true;
      shownSinceLoad = true;
      if (own) own.hidden = true;
      if (dialog.classList.contains('show')) frame.focus();
    },
  };
}
