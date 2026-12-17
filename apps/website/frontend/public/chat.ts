// The chat's window on the published page: its frame gets the chat page's address as the visitor nears the button or a
// «Chat» link (the pointer over it, a finger on it or the keyboard's focus) or, at the latest, as the window opens
// (Bootstrap's `show.bs.modal`), so the chat is there when it opens and a visit that never goes near it loads neither
// its page nor reCAPTCHA. Once open, the frame has the focus; the page inside paints the window's one header, and its
// close button and Escape ask the window to close, which only this site's own frame may, also while it still opens.
import Modal from 'bootstrap/js/src/modal.js';

import { CLOSE_WINDOW } from '../../../../base/frontend/lib/public-window';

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
  dialog.addEventListener('shown.bs.modal', () => {
    opening = false;
    frame.focus();
  });
  const close = (): void => {
    if (opening) dialog.addEventListener('shown.bs.modal', () => deps.hide(dialog), { once: true });
    else deps.hide(dialog);
  };
  deps.win.addEventListener('message', (event) => {
    const fromItsFrame = event.origin === deps.win.location.origin && event.source === frame.contentWindow;
    if (fromItsFrame && event.data === CLOSE_WINDOW) close();
  });
}
