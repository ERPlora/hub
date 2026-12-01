// No height or height cap of the Hub is measured by the screen. In Chrome on a tablet or a phone `vh` also counts the
// strip under the address bar, and the interface size of «My profile» is a zoom on the page that makes every viewport
// unit grow with it: a window capped by `vh` came out taller than the page, with its ✕ and its buttons cut off. A
// window is measured by the box of its `ion-modal`, which covers exactly the page on view; anything else, by what
// holds it or, inside a page, by the page's content (`cqh`). This guard reads the styles of base, of each app and of
// the Hub's entry, and there may be no `height`, `max-height`, `--height` or `--max-height` in a viewport unit left.
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const BY_THE_PAGE =
  "cap a window by its ion-modal's box (`--height: min(720px, 100%)`) and anything else by what holds it or by the page's content (`cqh`), never by the screen (`vh`, `dvh`, `svh`…)";

const HEIGHT = /(?<![\w-])(?:--)?(?:max-?)?(?:height|block-?size)\s*:\s*([^;{}<>]*)/gi;
const SCREEN_UNIT = /\d(?:[dls]?(?:vh|vb|vmin|vmax))(?![\w-])/i;

/** `text` with its block comments blanked, line breaks kept: what a comment says about `vh` is no style. */
function withoutComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

/** The lines of a stylesheet or a component (`name`, a `.css` or a `.vue`) that give a height or a height cap (also
 *  by its logical name, `block-size`) in a unit of the screen; the value may be on the lines after its property. */
export function screenHeights(text: string, name: string): number[] {
  if (!name.endsWith('.css') && !name.endsWith('.vue')) return [];
  const style = withoutComments(text);
  const lines = [...style.matchAll(HEIGHT)]
    .filter((match) => SCREEN_UNIT.test(match[1]))
    .map((match) => style.slice(0, match.index).split('\n').length);
  return [...new Set(lines)];
}

describe('guardrail: no window or sheet of the Hub is measured by the screen', () => {
  it('finds a height or a height cap in a unit of the screen, and nothing else', () => {
    const planted = [
      '<template>',
      '  <div style="max-height: 50vh">',
      "  <div :style=\"{ maxHeight: '40dvh' }\">",
      '</template>',
      '<style>',
      'ion-modal.sheet {',
      '  --height: min(90vh, 44rem);',
      '  --max-height: calc(100svh - 2rem);',
      '}',
      '.list { max-height: min(50lvh, 18rem); overflow: auto; }',
      '.preview {',
      '  height: calc(100vh - 160px);',
      '  height: 40VMIN;',
      '}',
      // Not a height in a unit of the screen: by the page, by its content, a width, a minimum, a line, a comment.
      'ion-modal.doc { --height: min(720px, 100%); }',
      '.thread { max-height: min(55cqh, 34rem); }',
      '.side { width: 94vw; min-height: 100vh; line-height: 1.2; --ion-height: 10vh; }',
      '/* never `max-height: 100vh`:',
      '   it counts the address bar */',
      '.box { height: 12rem; }',
      // The logical names of a height, and a value on the line after its property.
      '.logical { max-block-size: 80vh; }',
      '.logical-box {',
      '  block-size: 100dvh;',
      '}',
      '.wrapped {',
      '  max-height:',
      '    min(80vh, 40rem);',
      '}',
      '.not-a-cap { min-block-size: 100vh; inline-size: 90vw; }',
      '</style>',
    ].join('\n');
    expect(screenHeights(planted, 'Planted.vue')).toEqual([2, 3, 7, 8, 10, 12, 13, 21, 23, 26]);
    expect(screenHeights('.sheet {\n  max-height: 92vh;\n}', 'sheet.css')).toEqual([2]);
    expect(screenHeights("const style = { maxHeight: '50vh' };", 'style.ts')).toEqual([]);
  });

  it('none is left in base, the apps or the Hub’s entry', async () => {
    const frontends = [...hubFrontends({ ui: false }), { app: 'frontend', dir: join(HUB, 'frontend') }];
    const found = await findingsByApp(frontends, screenHeights, { kind: 'styles' });
    expect(found, BY_THE_PAGE).toEqual({});
  }, NO_CLOCK);
});
