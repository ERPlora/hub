import type { Page } from '@playwright/test';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { openInside } from './router';

type Mounted = HTMLElement & { __vue_app__?: unknown };

/** A page run in this document, as Playwright runs its functions in the browser: `waitForFunction` polls until true. */
const thisDocument = {
  evaluate: async <A>(fn: (arg: A) => unknown, arg: A) => fn(arg),
  waitForFunction: async (fn: () => unknown) => {
    for (let poll = 0; poll < 100; poll += 1) {
      if (fn()) return;
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    throw new Error('waitForFunction: still false');
  },
} as unknown as Page;

function appRoot(): Mounted {
  const root = document.createElement('div') as Mounted;
  root.id = 'app';
  document.body.append(root);
  return root;
}

afterEach(() => document.body.replaceChildren());

describe('openInside', () => {
  it('opens the path once the Hub has mounted, also when asked while the page still starts', async () => {
    const root = appRoot();
    const push = vi.fn().mockResolvedValue(undefined);
    setTimeout(() => {
      root.__vue_app__ = { config: { globalProperties: { $router: { push } } } };
    }, 5);
    await openInside(thisDocument, '/customer/customers');
    expect(push).toHaveBeenCalledWith('/customer/customers');
  });
});
