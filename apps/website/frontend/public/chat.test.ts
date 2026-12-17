// The chat's window on the published page (`website/_chat_button.html`): Bootstrap opens it by its data attributes, and
// its frame waits without an address until the window first opens, so a visit that never opens the chat loads neither
// its page nor reCAPTCHA. Opened again, the frame keeps the conversation as it was.
import { describe, expect, it } from 'vitest';

import { loadChatOnOpen } from './chat';

const CHAT = '/p/a/chat';

function page(withWindow = true): Document {
  const doc = document.implementation.createHTMLDocument('site');
  doc.body.innerHTML = withWindow
    ? `<div class="modal" id="ws-chat-window" data-ep-chat-window><iframe title="Write to us" data-src="${CHAT}"></iframe></div>`
    : `<a href="https://a.erplora.com${CHAT}" data-ep-chat>Chat</a>`;
  return doc;
}

const frame = (doc: Document) => doc.querySelector('iframe') as HTMLIFrameElement;
/** What Bootstrap dispatches on the window as it starts to open it. */
const opening = (doc: Document) => doc.getElementById('ws-chat-window')?.dispatchEvent(new Event('show.bs.modal'));

describe('loadChatOnOpen', () => {
  it('leaves the frame without an address until the window opens', () => {
    const doc = page();
    loadChatOnOpen(doc);
    expect(frame(doc).getAttribute('src')).toBeNull();
  });

  it('gives the frame the chat page as the window first opens', () => {
    const doc = page();
    loadChatOnOpen(doc);
    opening(doc);
    expect(frame(doc).getAttribute('src')).toBe(CHAT);
  });

  it('opened again, keeps the frame where it was', () => {
    const doc = page();
    loadChatOnOpen(doc);
    opening(doc);
    // Where the frame is now, as its page left it (a conversation's key read from its address).
    frame(doc).setAttribute('src', `${CHAT}#kept`);
    opening(doc);
    expect(frame(doc).getAttribute('src')).toBe(`${CHAT}#kept`);
  });

  it('does nothing on a page whose button leads to the chat page (its own domain) or that has no chat', () => {
    const linked = page(false);
    expect(() => loadChatOnOpen(linked)).not.toThrow();
    expect(linked.querySelector('iframe')).toBeNull();
    expect(() => loadChatOnOpen(document.implementation.createHTMLDocument('none'))).not.toThrow();
  });
});
