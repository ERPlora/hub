// The title of a sheet (an `ion-modal`) reads whole: Ionic cuts the text written straight into an `ion-title` to one
// line with «…», and a sheet often says nowhere else whose it is. Inside an element of its own,
// `<ion-title><span>{{ name }}</span></ion-title>`, the theme of @erplora/ui lets it take the lines it needs. This guard
// reads the components of base, of each app and of the shared `ui`, and there may be none with a sheet whose title holds
// data (a name, a label it is given) as bare text. A fixed text of ours, `{{ t('app.sheet.title') }}`, is a few words
// and may stay bare; the bar of the shell has no sheet, and its title stays on one line.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const WRAP_IT = 'write a sheet’s title that holds data in an element, <ion-title><span>…</span></ion-title>: bare text is cut with «…»';

const SHEET = /<(?:ion-modal|IonModal)(?=[\s/>])/;
const TITLES = /<(ion-title|IonTitle)(?=[\s>])[^>]*>([\s\S]*?)<\/\1>/g;
const CLOSES_ITSELF = /<[\w-]+(?:"[^"]*"|[^"<>])*\/>/g;
const INNERMOST = /<([\w-]+)(?:"[^"]*"|[^"<>])*>[^<]*<\/\1>/g;
const FIXED = /^\{\{\s*\$?t\('[^']+'\)\s*\}\}$/;

/** The words of a title outside any element: its elements taken out, the innermost first. */
function outsideElements(title: string): string {
  const rest = title.replace(CLOSES_ITSELF, '').replace(INNERMOST, '');
  return rest === title ? rest.trim() : outsideElements(rest);
}

/** The lines of a component's titles that hold data as bare text, when it paints a sheet. */
export function bareSheetTitles(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || !SHEET.test(text)) return [];
  return [...text.matchAll(TITLES)]
    .filter(([, , title]) => {
      const bare = outsideElements(title);
      return bare !== '' && !FIXED.test(bare);
    })
    .map((title) => text.slice(0, title.index).split('\n').length);
}

describe('guardrail: the title of every sheet of the Hub and of @erplora/ui reads whole', () => {
  it('finds data written straight into the ion-title of a sheet, and nothing else', () => {
    const sheet = (...title: string[]) => ['<template>', '  <ion-modal>', ...title, '  </ion-modal>', '</template>'].join('\n');

    expect(bareSheetTitles(sheet('<ion-title>{{ name }}</ion-title>'), 'Bare.vue')).toEqual([3]);
    expect(bareSheetTitles(sheet('<ion-title', '  data-testid="title"', '>', '  {{ name }}', '</ion-title>'), 'Lines.vue')).toEqual([3]);
    expect(bareSheetTitles(sheet('<ion-title><i class="dot" /> {{ name }}</ion-title>'), 'Beside.vue')).toEqual([3]);
    expect(bareSheetTitles(sheet('<ion-title><i class="dot" /> {{ name }} <b>{{ count }}</b></ion-title>'), 'Between.vue')).toEqual([3]);
    expect(bareSheetTitles('<template><IonModal><IonTitle>{{ label }}</IonTitle></IonModal></template>', 'Pascal.vue')).toEqual([1]);
    expect(bareSheetTitles(sheet("<ion-title>{{ t('app.sheet.title', { name }) }}</ion-title>"), 'Named.vue')).toEqual([3]);

    expect(bareSheetTitles(sheet('<ion-title><span>{{ name }}</span></ion-title>'), 'Whole.vue')).toEqual([]);
    expect(bareSheetTitles(sheet('<ion-title><span><i v-if="a > b" /><span>{{ name }}</span></span></ion-title>'), 'Nested.vue')).toEqual([]);
    expect(bareSheetTitles(sheet("<ion-title>{{ t('app.sheet.title') }}</ion-title>", "<ion-title>{{ $t('app.close') }}</ion-title>"), 'Fixed.vue')).toEqual([]);
    expect(bareSheetTitles('<template><ion-title>{{ name }}</ion-title></template>', 'Bar.vue')).toEqual([]);
    expect(bareSheetTitles(sheet('<ion-title>{{ name }}</ion-title>'), 'notes.ts')).toEqual([]);
  });

  it('none is left in base, the apps or @erplora/ui', async () => {
    const found = await findingsByApp(hubFrontends({ ui: true }), bareSheetTitles);
    expect(found, WRAP_IT).toEqual({});
  }, NO_CLOCK);
});
