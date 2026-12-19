// The chat page's own bundle (`frontend/chat-page.ts`, Vite's `chat` input; `public_entries` of apps/chat, which base's
// public door serves, base/public_page.py): Bootstrap 5's stylesheet, the website's own (its palette and letters, which
// the page wears while the business publishes it) and the chat page's; Bootstrap's collapse for the website's bar on a
// phone; the device's light or dark for a page in «Auto»; and the page itself. Nothing of Ionic nor of the Hub's shell.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

const loaded = vi.hoisted(() => ({ css: [] as string[], mode: vi.fn(), screen: vi.fn(), mount: vi.fn() }));

const sheet = (name: string) => () => {
  loaded.css.push(name);
  return {};
};
vi.mock('bootstrap/dist/css/bootstrap.min.css', () => sheet('bootstrap')());
vi.mock('../apps/website/frontend/public/site.css', () => sheet('site')());
vi.mock('../apps/chat/frontend/public/chat-page.css', () => sheet('chat')());
vi.mock('../apps/website/frontend/public/mode', () => ({ followColourMode: loaded.mode }));
vi.mock('../apps/website/frontend/public/screen', () => ({ holdScreenUnderMenu: loaded.screen }));
vi.mock('../apps/chat/frontend/public/mount', () => ({ mountChatPage: loaded.mount }));

const HUB = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** What the chat page never imports: Ionic, the Hub's shell and components (whose entries bring Ionic and the Hub's styles
 *  with them), the SPA. A package's own entry is the bundler's to shake (the SDK's names nothing of Ionic the page uses):
 *  the walk follows our files, by their paths, as far as they go, also into @erplora/ui's own files. */
const BANNED = /^(@ionic\/|@erplora\/ui(\/shell|\/components)?$|vue-router$)|frontend\/main(\.ts)?$/;
/** Every import of a module's code (not a type's): plain, side-effect, re-export and dynamic. */
const IMPORTS = [
  /\bimport\s+(?!type\s)[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
  /\bimport\s*['"]([^'"]+)['"]/g,
  /\bexport\s+(?!type\s)(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

function fileOf(from: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null;
  const base = resolve(dirname(from), specifier);
  return [base, `${base}.ts`, join(base, 'index.ts')].find((path) => existsSync(path) && /\.(ts|vue)$/.test(path)) ?? null;
}

/** What `entry` brings, transitively: every specifier each of its modules imports, by the module. */
function bundleOf(entry: string): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  const queue = [join(HUB, entry)];
  while (queue.length) {
    const file = queue.pop() as string;
    if (seen.has(file)) continue;
    const source = readFileSync(file, 'utf8');
    const code = file.endsWith('.vue') ? [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n') : source;
    const specifiers = IMPORTS.flatMap((pattern) => [...code.matchAll(pattern)].map((m) => m[1]));
    seen.set(file, specifiers);
    for (const specifier of specifiers) {
      const next = fileOf(file, specifier);
      if (next) queue.push(next);
    }
  }
  return seen;
}

describe('frontend/chat-page.ts', () => {
  it('brings Bootstrap’s stylesheet, the website’s and the chat page’s, in that order', async () => {
    await import('./chat-page');
    expect(loaded.css).toEqual(['bootstrap', 'site', 'chat']);
  });

  it('follows the device’s light or dark, holds the screen under the website’s menu, then mounts the page', async () => {
    await import('./chat-page');
    expect([loaded.mode.mock.calls.length, loaded.screen.mock.calls.length, loaded.mount.mock.calls.length]).toEqual([1, 1, 1]);
  });

  it('brings nothing of Ionic nor of the Hub’s shell, components or SPA, however deep', () => {
    const bundle = bundleOf('frontend/chat-page.ts');
    const banned = [...bundle].flatMap(([file, specifiers]) =>
      specifiers.filter((specifier) => BANNED.test(specifier)).map((specifier) => `${relative(HUB, file)}: ${specifier}`),
    );
    expect(banned).toEqual([]);
    // The walk reaches the page itself and what it shares with the Hub's chat.
    expect([...bundle.keys()].map((file) => relative(HUB, file))).toEqual(
      expect.arrayContaining(['apps/chat/frontend/public/ChatPage.vue', 'apps/chat/frontend/composables/useConversation.ts']),
    );
  });

  it('the walk catches what it bans, however deep', () => {
    expect(['@ionic/vue', '@erplora/ui/shell', '@erplora/ui/components', '@erplora/ui', '../frontend/main'].every((s) => BANNED.test(s))).toBe(true);
    expect(['vue', '@erplora/ui/sdk', 'bootstrap/js/src/collapse.js', './ui-parts'].some((s) => BANNED.test(s))).toBe(false);
  });
});
