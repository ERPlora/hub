// The chat page's icons (the attach and send buttons, the way back to the website, a file of a message): Ionicons
// (`ion:`, the default set, MIT) as `ionicons/icons` writes them, each a `--ws-icon` of chat-page.css that the website's
// own `ws-icon` (site.css, which the page loads) paints as a mask in the text's colour, so they follow the website's
// palette; the empty or closed chat paints the website's own `ws-icon-chat`. An outline icon (the paperclip, the arrow)
// draws its strokes through ion-icon's CSS classes, which a mask never sees: in the mask those classes are written as
// the attributes they stand for (no fill, a stroke, and its width where the icon gives none).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as ionicons from 'ionicons/icons';
import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(join(HERE, 'chat-page.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Each hook and the Ionicons icon it is. */
const ICONS: Record<string, string> = {
  attach: 'attach',
  back: 'arrowBack',
  file: 'document',
  send: 'send',
};
const vue = readdirSync(HERE).filter((file) => file.endsWith('.vue')).map((file) => readFileSync(join(HERE, file), 'utf8'));

const written = new Map(
  [...CSS.matchAll(/\.chat-icon-([a-z]+)\s*\{\s*--ws-icon:\s*url\("([^"]+)"\);?\s*\}/g)].map(([, name, url]) => [name, url]),
);

/** Every `chat-icon-<name>` the page's components paint. */
function painted(): Set<string> {
  return new Set(vue.flatMap((source) => [...source.matchAll(/\bchat-icon-([a-z]+)\b/g)].map(([, name]) => name)));
}

/** Ionicons' `icon` as a mask draws it: its outline classes as attributes. */
function asMask(icon: string): string {
  return icon
    .replace("class='ionicon-fill-none ionicon-stroke-width'", "fill='none' stroke='black' stroke-width='32'")
    .replace("class='ionicon-fill-none'", "fill='none' stroke='black'");
}

describe('the chat page’s icons', () => {
  it('chat-page.css has each icon the page paints, and no other', () => {
    expect([...written.keys()].sort()).toEqual(Object.keys(ICONS).sort());
    expect([...painted()].sort()).toEqual(Object.keys(ICONS).sort());
  });

  it('paints each with the website’s own icon and its chat bubbles, with no icon class of its own', () => {
    const icons = vue.flatMap((source) => [...source.matchAll(/class="([^"]*\b(?:chat|ws)-icon\b[^"]*)"/g)].map(([, names]) => names));
    expect(icons.length).toBeGreaterThan(0);
    for (const names of icons) expect(names.split(' ')).toContain('ws-icon');
    expect(vue.some((source) => /\bws-icon ws-icon-chat\b/.test(source))).toBe(true);
    expect(CSS).not.toMatch(/\.chat-icon\s*\{|--chat-icon|\.chat-icon-chat\b/);
  });

  it.each(Object.entries(ICONS))('chat-icon-%s is Ionicons’ «%s»', (name, icon) => {
    const drawn = asMask((ionicons as Record<string, string>)[icon]);
    expect(written.get(name)).toBe(drawn);
    expect(drawn).not.toMatch(/class='ionicon-(fill-none|stroke-width)|"/);
  });
});
