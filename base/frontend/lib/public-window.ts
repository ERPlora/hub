// A public page inside its business's website's own window: the chat's, in a frame of the same host
// (`apps/website/templates/website/_chat_button.html`), whose one header the page paints. Once it shows, it tells the
// website, which then hides the window's own close button; its close button and its Escape ask the website to close
// the window. Each is a message to the site that frames it, its own origin only, which the website checks too
// (`apps/website/frontend/public/chat.ts`).

/** What the page posts to the website to close the window, and to say that it shows, with its own close button. */
export const CLOSE_WINDOW = 'erplora:close-window';
export const PAGE_SHOWN = 'erplora:page-shown';

interface FramedWindow {
  /** The frame that holds the page, seen only from a page of the same site. */
  frameElement: Element | null;
  parent: Pick<Window, 'postMessage'>;
  location: Pick<Location, 'origin'>;
}

/** Whether the page is inside a frame of its own site (another site's frame is not visible to it). */
export function inTheWindow(win: FramedWindow = window): boolean {
  return win.frameElement !== null;
}

/** Asks the website around the page to close its window; nothing outside one. */
export function closeTheWindow(win: FramedWindow = window): void {
  if (inTheWindow(win)) win.parent.postMessage(CLOSE_WINDOW, win.location.origin);
}

/** Tells the website around the page that it shows, with its own close button; nothing outside a window. */
export function pageShown(win: FramedWindow = window): void {
  if (inTheWindow(win)) win.parent.postMessage(PAGE_SHOWN, win.location.origin);
}
