// A public page inside its business's website's own window (the chat's, a frame of the same host): it knows it is one,
// it tells the website once it shows (with its own close button), and its close button and its Escape ask the website
// to close the window, to that same site only.
import { describe, expect, it, vi } from 'vitest';

import { CLOSE_WINDOW, closeTheWindow, inTheWindow, PAGE_SHOWN, pageShown } from './public-window';

function framed(frameElement: Element | null) {
  const postMessage = vi.fn();
  const win = { frameElement, parent: { postMessage }, location: { origin: 'https://a.erplora.com' } };
  return { win, postMessage };
}

describe('public window', () => {
  it('is the window’s page only inside a frame of its own site', () => {
    expect(inTheWindow(framed(document.createElement('iframe')).win)).toBe(true);
    // Unframed, or framed by another site (whose frame it cannot see).
    expect(inTheWindow(framed(null).win)).toBe(false);
  });

  it('asks its own site’s window to close', () => {
    const { win, postMessage } = framed(document.createElement('iframe'));
    closeTheWindow(win);
    expect(postMessage).toHaveBeenCalledWith(CLOSE_WINDOW, 'https://a.erplora.com');
  });

  it('asks nothing outside the window', () => {
    const { win, postMessage } = framed(null);
    closeTheWindow(win);
    pageShown(win);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('tells its own site’s window that it shows', () => {
    const { win, postMessage } = framed(document.createElement('iframe'));
    pageShown(win);
    expect(postMessage).toHaveBeenCalledWith(PAGE_SHOWN, 'https://a.erplora.com');
  });
});
