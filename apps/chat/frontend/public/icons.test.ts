// The chat page's icons (the attach and send buttons, the way back to the website, a file of a message, the empty or
// closed chat): Ionicons (`ion:`, the default set, MIT) as `ionicons/icons` writes them, baked into chat-page.css as CSS
// masks painted in the text's colour, so they follow the website's palette. An outline icon (the paperclip, the arrow)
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
  chat: 'chatbubbles',
  file: 'document',
  send: 'send',
};

const written = new Map(
  [...CSS.matchAll(/\.chat-icon-([a-z]+)\s*\{\s*--chat-icon:\s*url\("([^"]+)"\);?\s*\}/g)].map(([, name, url]) => [name, url]),
);

/** Every `chat-icon-<name>` the page's components paint. */
function painted(): Set<string> {
  const vue = readdirSync(HERE).filter((file) => file.endsWith('.vue'));
  return new Set(vue.flatMap((file) => [...readFileSync(join(HERE, file), 'utf8').matchAll(/\bchat-icon-([a-z]+)\b/g)].map(([, name]) => name)));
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

  it.each(Object.entries(ICONS))('chat-icon-%s is Ionicons’ «%s»', (name, icon) => {
    const drawn = asMask((ionicons as Record<string, string>)[icon]);
    expect(written.get(name)).toBe(drawn);
    expect(drawn).not.toMatch(/class='ionicon-(fill-none|stroke-width)|"/);
  });
});
