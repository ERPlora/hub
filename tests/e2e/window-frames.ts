// A window watched frame by frame while it closes. Ionic keeps a closing window painted while its leave animation plays,
// so whatever its page changes before closing it, or in the same tick, is seen for that moment (hub#4973, hub#5110).
import type { Page } from '@playwright/test';

/** What a window showed, frame by frame, until it was gone: each title, row of buttons, field value and text once. */
export interface Seen {
  titles: string[];
  buttons: string[];
  fields: Record<string, string[]>;
  /** The words of each element of `texts`, by its `data-testid`. */
  texts: Record<string, string[]>;
}

/** Starts watching the window `testid` on every frame, until it leaves the page or 5 s pass; `seen` waits for that.
 *  `texts` are the `data-testid` of what it says besides its title, buttons and fields. */
export async function watchTheWindow(page: Page, testid: string, texts: string[] = []): Promise<{ seen: () => Promise<Seen> }> {
  await page.evaluate(
    ([id, said]) => {
      const seen = { titles: [] as string[], buttons: [] as string[], fields: {} as Record<string, string[]>, texts: {} as Record<string, string[]> };
      const once = (list: string[], value: string) => void (list.includes(value) || list.push(value));
      const words = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
      const ends = Date.now() + 5000;
      const done = new Promise<typeof seen>((resolve) => {
        const look = () => {
          const window = document.querySelector(`ion-modal[data-testid="${id}"] .ion-delegate-host`);
          if (!window || Date.now() > ends) return resolve(seen);
          for (const title of window.querySelectorAll('ion-title')) once(seen.titles, words(title));
          const buttons = [...window.querySelectorAll('.ep-form-modal__footer ion-button')].map(words);
          once(seen.buttons, buttons.join(' | '));
          for (const field of window.querySelectorAll('ion-input[data-testid], ion-textarea[data-testid]')) {
            const name = field.getAttribute('data-testid') ?? '';
            once((seen.fields[name] ??= []), String((field as HTMLElement & { value?: unknown }).value ?? ''));
          }
          for (const name of said) once((seen.texts[name] ??= []), words(window.querySelector(`[data-testid="${name}"]`)));
          requestAnimationFrame(look);
        };
        look();
      });
      (window as unknown as { windowSeen: Promise<typeof seen> }).windowSeen = done;
    },
    [testid, texts] as const,
  );
  return { seen: () => page.evaluate(() => (window as unknown as { windowSeen: Promise<Seen> }).windowSeen) };
}
