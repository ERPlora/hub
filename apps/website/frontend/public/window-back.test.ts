// The browser's Back with a window open over the published page (the chat's, which fills a phone's screen): it closes the
// window and the visitor stays; with none open, one press leaves the page, as always.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { backClosesWindow } from './window-back';

/** The browser's history from this page on: `popstate` comes as the person goes back. */
function browser() {
  const events = new EventTarget();
  const entries: unknown[] = [null];
  let at = 0;
  const history = {
    get state() {
      return entries[at];
    },
    pushState: vi.fn((state: unknown) => {
      entries.splice(++at, Infinity, state);
    }),
    replaceState: (state: unknown) => {
      entries[at] = state;
    },
    back: vi.fn(),
  };
  const back = () => {
    at -= 1;
    events.dispatchEvent(new Event('popstate'));
  };
  return { win: Object.assign(events, { history }) as unknown as Window, history, back, follow: () => entries.splice(++at, Infinity, null) };
}

describe('backClosesWindow', () => {
  let dialog: HTMLElement;
  let page: ReturnType<typeof browser>;
  const close = vi.fn();
  const says = (event: string) => dialog.dispatchEvent(new Event(`${event}.bs.modal`));

  beforeEach(() => {
    close.mockReset();
    dialog = document.createElement('div');
    page = browser();
    backClosesWindow(dialog, close, page.win);
  });

  it('closes the open window and the page stays', () => {
    says('show');
    page.back();
    expect(close).toHaveBeenCalledTimes(1);
    expect(page.history.back).not.toHaveBeenCalled();
  });

  it('with the window closed by its own button, one press leaves the page', () => {
    says('show');
    says('hide');
    page.back();
    expect(close).not.toHaveBeenCalled();
    expect(page.history.back).toHaveBeenCalledTimes(1);
  });

  it('opened again, the page keeps its one step', () => {
    says('show');
    says('hide');
    says('show');
    expect(page.history.pushState).toHaveBeenCalledTimes(1);
    page.back();
    says('hide');
    says('show');
    expect(page.history.pushState).toHaveBeenCalledTimes(2);
  });

  it('from a part of the page followed since (a «#»), Back returns to where the visitor was', () => {
    says('show');
    page.back();
    says('hide');
    page.follow();
    page.back();
    expect(page.history.back).not.toHaveBeenCalled();
  });
});
