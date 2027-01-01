// A jump to a category or a section lands just under the sticky top bar (site.css, `scroll-margin-top`), and the bar is
// as tall as it is drawn: one row with a short name, two when a long name leaves no room for «Log in» and the menu's
// button, and more with its menu open on a phone. The page carries the bar's real height in `--ws-bar-height`, kept up
// to date as the bar changes.
import { describe, expect, it } from 'vitest';

import { followBarHeight } from './bar';

/** A ResizeObserver the test drives: `resize` reports a change of size, as the browser does after layout. */
class FakeObserver {
  static last: FakeObserver | undefined;
  observed: Element[] = [];
  constructor(private readonly callback: ResizeObserverCallback) {
    FakeObserver.last = this;
  }
  observe(target: Element): void {
    this.observed.push(target);
  }
  unobserve(): void {}
  disconnect(): void {}
  resize(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

function page(bar = true): { doc: Document; header: HTMLElement | null; height: { value: number } } {
  const doc = document.implementation.createHTMLDocument('site');
  doc.body.innerHTML = bar
    ? '<header data-ep-section="topbar" class="sticky-top"><nav class="navbar"></nav></header><main></main>'
    : '<main data-ep-page></main>';
  const header = doc.querySelector<HTMLElement>('header[data-ep-section="topbar"]');
  const height = { value: 78 };
  if (header) header.getBoundingClientRect = () => ({ height: height.value }) as DOMRect;
  return { doc, header, height };
}

const barHeight = (doc: Document): string => doc.documentElement.style.getPropertyValue('--ws-bar-height');

describe('followBarHeight', () => {
  it('carries the bar’s height as the page opens', () => {
    const { doc } = page();
    followBarHeight(doc, FakeObserver as unknown as typeof ResizeObserver);
    expect(barHeight(doc)).toBe('78px');
  });

  it('follows the bar when it grows to two rows or opens its menu, and when it shrinks back', () => {
    const { doc, header, height } = page();
    followBarHeight(doc, FakeObserver as unknown as typeof ResizeObserver);
    expect(FakeObserver.last?.observed).toEqual([header]);
    height.value = 116.5;
    FakeObserver.last?.resize();
    expect(barHeight(doc)).toBe('116.5px');
    height.value = 78;
    FakeObserver.last?.resize();
    expect(barHeight(doc)).toBe('78px');
  });

  it('a page without the bar (the chat in the website’s window) is left as it is', () => {
    const { doc } = page(false);
    FakeObserver.last = undefined;
    followBarHeight(doc, FakeObserver as unknown as typeof ResizeObserver);
    expect(barHeight(doc)).toBe('');
    expect(FakeObserver.last).toBeUndefined();
  });
});
