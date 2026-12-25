// The answer of a write lost on its way: the server does it and the connection is cut before the browser hears of it.
import { expect, type Page } from '@playwright/test';

export interface SaidAnswer {
  status: number;
  body: unknown;
}

/** The next POST to `path` reaches the server and its answer never gets to the page; later ones go through. Returns what
 *  the server had said. */
export async function loseTheAnswer(page: Page, path: string): Promise<() => SaidAnswer> {
  let said: SaidAnswer | null = null;
  await page.route(`**/api${path}`, async (route) => {
    if (route.request().method() !== 'POST' || said) return route.fallback();
    const response = await route.fetch();
    said = { status: response.status(), body: await response.json() };
    await route.abort('connectionreset');
  });
  return () => {
    expect(said, `POST ${path} reached the server`).not.toBeNull();
    return said!;
  };
}
