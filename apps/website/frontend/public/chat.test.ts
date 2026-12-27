// The chat's window on the published page (`website/_chat_button.html`): Bootstrap opens it by its data attributes, and
// its frame gets its address as the visitor nears the button or a «Chat» link (the pointer over it, a finger on it or
// the keyboard's focus), so the chat is there when the window opens and a visit that never goes near the chat loads
// neither its page nor reCAPTCHA. Opened again, the frame keeps the conversation as it was. The page inside paints the
// window's one header: its close button and its Escape ask the window to close, from the frame of this same site only.
import { describe, expect, it, vi } from 'vitest';

import { CLOSE_WINDOW, PAGE_SHOWN } from '../../../../base/frontend/lib/public-window';
import { readyChatWindow } from './chat';

const FRAME = '/chat?embed=1';

function page(withWindow = true): Document {
  const doc = document.implementation.createHTMLDocument('site');
  doc.body.innerHTML = withWindow
    ? `<button type="button" data-bs-toggle="modal" data-bs-target="#ws-chat-window" data-ep-chat></button>
       <a href="/chat" role="button" data-bs-toggle="modal" data-bs-target="#ws-chat-window" data-ep-chat-link>Chat</a>
       <div class="modal" id="ws-chat-window" data-ep-chat-window>
         <button type="button" class="btn-close" data-bs-dismiss="modal" data-ep-chat-close></button>
         <iframe title="Write to us" data-src="${FRAME}"></iframe>
       </div>`
    : `<a href="https://a.erplora.com/chat" data-ep-chat>Chat</a>`;
  return doc;
}

const frame = (doc: Document) => doc.querySelector('iframe') as HTMLIFrameElement;
const dialog = (doc: Document) => doc.getElementById('ws-chat-window') as HTMLElement;
/** What Bootstrap dispatches on the window as it starts to open it. */
const opening = (doc: Document) => dialog(doc).dispatchEvent(new Event('show.bs.modal'));

function ready(doc: Document) {
  const hide = vi.fn();
  readyChatWindow(doc, { hide, win: window });
  return hide;
}

describe('readyChatWindow', () => {
  it('leaves the frame without an address while nobody nears the chat', () => {
    const doc = page();
    ready(doc);
    expect(frame(doc).getAttribute('src')).toBeNull();
  });

  it.each([
    ['the pointer over the button', '[data-ep-chat]', 'pointerenter'],
    ['a finger on the button', '[data-ep-chat]', 'pointerdown'],
    ['the keyboard on the button', '[data-ep-chat]', 'focus'],
    ['the pointer over «Chat»', '[data-ep-chat-link]', 'pointerenter'],
  ])('loads the chat page in the frame with %s, before it is pressed', (_, selector, type) => {
    const doc = page();
    ready(doc);
    doc.querySelector(selector)?.dispatchEvent(new Event(type));
    expect(frame(doc).getAttribute('src')).toBe(FRAME);
  });

  it('loads it as the window opens, whatever opened it', () => {
    const doc = page();
    ready(doc);
    opening(doc);
    expect(frame(doc).getAttribute('src')).toBe(FRAME);
  });

  it('opened again, keeps the frame where it was', () => {
    const doc = page();
    ready(doc);
    opening(doc);
    // Where the frame is now, as its page left it.
    frame(doc).setAttribute('src', `${FRAME}#kept`);
    doc.querySelector('[data-ep-chat]')?.dispatchEvent(new Event('pointerenter'));
    opening(doc);
    expect(frame(doc).getAttribute('src')).toBe(`${FRAME}#kept`);
  });

  it('closed, leaves the website where the visitor had it, though an iPhone’s keyboard moved it under the window', () => {
    const doc = page();
    ready(doc);
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const scrollY = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(480);
    opening(doc);
    scrollY.mockReturnValue(840);
    dialog(doc).dispatchEvent(new Event('hidden.bs.modal'));
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 480, behavior: 'instant' });
    vi.restoreAllMocks();
  });

  it('closes the window when the page in its frame asks, from this same site', () => {
    const doc = page();
    const hide = ready(doc);
    const asked = { data: CLOSE_WINDOW, origin: window.location.origin, source: frame(doc).contentWindow };
    window.dispatchEvent(new MessageEvent('message', asked));
    expect(hide).toHaveBeenCalledWith(dialog(doc));
  });

  it('closes it once it is open when the page asks while it still opens (Bootstrap ignores a close then)', () => {
    const doc = page();
    const hide = ready(doc);
    opening(doc);
    window.dispatchEvent(new MessageEvent('message', { data: CLOSE_WINDOW, origin: window.location.origin, source: frame(doc).contentWindow }));
    expect(hide).not.toHaveBeenCalled();
    dialog(doc).dispatchEvent(new Event('shown.bs.modal'));
    expect(hide).toHaveBeenCalledTimes(1);
    dialog(doc).dispatchEvent(new Event('shown.bs.modal'));
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another site', { origin: 'https://evil.example' }],
    ['another window of this site', { source: window }],
    ['another message', { data: 'close' }],
  ])('does not close it for %s', (_, change) => {
    const doc = page();
    const hide = ready(doc);
    const asked = { data: CLOSE_WINDOW, origin: window.location.origin, source: frame(doc).contentWindow, ...change };
    window.dispatchEvent(new MessageEvent('message', asked as MessageEventInit));
    expect(hide).not.toHaveBeenCalled();
  });

  it('gives the frame the focus once the window is open with the chat page shown, so the keyboard goes on inside it', () => {
    const doc = page();
    ready(doc);
    const focus = vi.spyOn(frame(doc), 'focus');
    window.dispatchEvent(new MessageEvent('message', { data: PAGE_SHOWN, origin: window.location.origin, source: frame(doc).contentWindow }));
    dialog(doc).dispatchEvent(new Event('shown.bs.modal'));
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('leaves the focus in the window while the chat page has not shown, where Escape still closes it, and moves it in once it shows', () => {
    const doc = page();
    ready(doc);
    const focus = vi.spyOn(frame(doc), 'focus');
    dialog(doc).dispatchEvent(new Event('shown.bs.modal'));
    expect(focus).not.toHaveBeenCalled();
    dialog(doc).classList.add('show');
    window.dispatchEvent(new MessageEvent('message', { data: PAGE_SHOWN, origin: window.location.origin, source: frame(doc).contentWindow }));
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('keeps the window’s own close button until the page in the frame shows, and shows it again if a load brings none', () => {
    const doc = page();
    ready(doc);
    const close = doc.querySelector('[data-ep-chat-close]') as HTMLButtonElement;
    const said = (data: string, change: Partial<MessageEventInit> = {}) =>
      window.dispatchEvent(new MessageEvent('message', { data, origin: window.location.origin, source: frame(doc).contentWindow, ...change }));
    expect(close.hidden).toBe(false);
    said(PAGE_SHOWN, { origin: 'https://evil.example' });
    expect(close.hidden).toBe(false);
    said(PAGE_SHOWN);
    frame(doc).dispatchEvent(new Event('load'));
    expect(close.hidden, 'the page shows its own').toBe(true);
    frame(doc).dispatchEvent(new Event('load'));
    expect(close.hidden, 'a load without the page (a 503, no network)').toBe(false);
  });

  it('does nothing on a page whose button leads to the chat page (its own domain) or that has no chat', () => {
    const linked = page(false);
    expect(() => ready(linked)).not.toThrow();
    expect(linked.querySelector('iframe')).toBeNull();
    expect(() => ready(document.implementation.createHTMLDocument('none'))).not.toThrow();
  });
});
