// The installed app, faked on the hub's own pages only (the SaaS's login stays a browser's), for the specs where the page
// itself prints against the Hub's real /ws/print (PRINTING-F18): the device's own id, which the app keeps across starts,
// and Tauri's global bridge with an `invoke` that keeps each printing command and answers as the tab's `e2e-print-mode`
// says (it outlives a reload, as the printer's state does) — `ok`, `fail` (every print refused, as a printer switched
// off), `drawer` (the paper prints, the drawer does not answer) or `cut` (every print cut off with part of it written:
// the app's bare code, as it rejects).
import type { Page } from '@playwright/test';

import { login } from './login';
import { A } from './stack';

// Filled in by the fake app's script in the page (`fakeAppScript`).
declare const ADDRESS_IN_PAGE: string;
declare const DEVICE_IN_PAGE: string;

export interface Call {
  command: string;
  args: Record<string, unknown> | undefined;
}

export type PrintMode = 'ok' | 'fail' | 'drawer' | 'cut';

function fakeApp(): void {
  if (!window.location.hostname.startsWith('a.')) return;
  window.localStorage.setItem('erplora.device_id', DEVICE_IN_PAGE);
  const state = {
    get mode() {
      return window.sessionStorage.getItem('e2e-print-mode') ?? 'ok';
    },
    calls: [] as { command: string; args: unknown }[],
  };
  Object.assign(window, { __e2ePrint: state });
  const prints = new Set(['erplora_print', 'erplora_test_print', 'erplora_open_drawer', 'print_document']);
  Object.assign(window, {
    __TAURI__: {
      core: {
        invoke: async (command: string, args?: unknown) => {
          if (!prints.has(command)) return null;
          state.calls.push({ command, args });
          if (state.mode === 'fail') throw `printer_unreachable: ${ADDRESS_IN_PAGE} did not answer`;
          if (state.mode === 'drawer' && command === 'erplora_open_drawer') throw `printer_unreachable: ${ADDRESS_IN_PAGE}`;
          if (state.mode === 'cut' && command !== 'erplora_open_drawer') throw 'print_outcome_unknown';
          return null;
        },
      },
    },
  });
}

/** The fake app with the printer's `address` and the device's own id (addInitScript serialises the function, not its scope). */
export function fakeAppScript(address: string, device: string): string {
  return `const ADDRESS_IN_PAGE = '${address}';\nconst DEVICE_IN_PAGE = '${device}';\n(${fakeApp.toString()})();`;
}

/** `page` signed in on hub `a` at `next` as the app on the device `device`, whose printer is at `address`. */
export async function appPage(page: Page, next: string, address: string, device: string): Promise<void> {
  await page.addInitScript({ content: fakeAppScript(address, device) });
  await login(page, A, next);
}

/** Every printing command the page asked the app, in order. */
export const calls = (page: Page): Promise<Call[]> =>
  page.evaluate(() => (window as unknown as { __e2ePrint: { calls: Call[] } }).__e2ePrint.calls);

export async function setMode(page: Page, mode: PrintMode): Promise<void> {
  await page.evaluate((m) => window.sessionStorage.setItem('e2e-print-mode', m), mode);
}
