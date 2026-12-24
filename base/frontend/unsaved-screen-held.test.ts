// Leaving a screen with changes the person has not saved asks «Discard changes?» first. The question is the bar's
// (`AppTopbar`, on every screen), and it asks it for every part of its screen that signs up with
// `useUnsavedScreen(dirty)` from its setup; `useSettingsForm` signs up on its own. This guard reads the components of
// base, of each app and of the shared `ui`: a component with a «Save» of its own on a screen (a key `….save`, or the
// footer of a settings form) and not inside a window it opens, which asks through its `canDismiss`, signs up. So a new
// screen with a «Save» that forgets it is caught before anyone loses what they typed. Only the «Save»s listed in
// LOSES_NOTHING, by their key and why, keep nothing unsaved; the list only shrinks: a key no longer painted fails too.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends, linesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const HOLD_IT =
  'a part of a screen with a «Save» of its own holds the screen while it has unsaved changes: useUnsavedScreen(dirty) in its setup (useSettingsForm already does), so leaving asks «Discard changes?»';

const SAVE = /<SettingsFormFooter\b|\bt\(\s*['"]([\w.]*\.save)['"]/g;
const LOSES_NOTHING: Record<string, string> = {
  'reports.notebook.save': 'it keeps the notebook as a report: a notebook not kept stays the person’s own until they start another',
};
const WINDOW = /<(FormModal|ion-modal|IonModal)(?=[\s/>])[\s\S]*?<\/\1>|<NameModal\s[\s\S]*?\/>/g;
const HOLDERS = new Set(['useUnsavedScreen', 'useSettingsForm']);

const holds = (text: string, name: string): boolean =>
  linesWhere(text, name, (node) => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && HOLDERS.has(node.expression.text)).length > 0;

/** The lines of a component's «Save» on its screen, when it does not hold the screen while it has unsaved changes. */
export function unheldSaves(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || holds(text, name)) return [];
  const start = text.indexOf('<template>');
  const end = text.lastIndexOf('</template>');
  if (start === -1 || end === -1) return [];
  const template = text.slice(start, end);
  const windows = [...template.matchAll(WINDOW)].map((match) => [match.index, match.index + match[0].length]);
  return [...template.matchAll(SAVE)]
    .filter((save) => !(save[1] in LOSES_NOTHING))
    .filter((save) => !windows.some(([from, to]) => save.index >= from && save.index < to))
    .map((save) => text.slice(0, start + save.index).split('\n').length);
}

describe('guardrail: every screen with a «Save» of its own asks before it is left with unsaved changes', () => {
  const component = (script: string, ...template: string[]) =>
    ['<script setup lang="ts">', script, '</script>', '', '<template>', ...template, '</template>'].join('\n');
  const SAVE_BUTTON = "  <ion-button @click=\"save\">{{ $t('tax.settings.save') }}</ion-button>";

  it('finds a «Save» of a screen that does not hold it, also the footer of a settings form', () => {
    expect(unheldSaves(component('const a = 1;', '  <form>', SAVE_BUTTON, '  </form>'), 'Settings.vue')).toEqual([7]);
    expect(unheldSaves(component('', '  <SettingsFormFooter :settings="settings" />'), 'Footer.vue')).toEqual([6]);
    expect(unheldSaves(component('', "  <TopbarButton :label=\"t('expense.review.save')\" />"), 'Bar.vue')).toEqual([6]);
    expect(unheldSaves(component('', '  <FormModal v-model:open="open" />', SAVE_BUTTON), 'After.vue')).toEqual([7]);
    expect(unheldSaves(component('// useUnsavedScreen(dirty) is not called here', SAVE_BUTTON), 'Comment.vue')).toEqual([6]);
  });

  it('lets a component that holds its screen be, and a «Save» inside a window it opens', () => {
    expect(unheldSaves(component('useUnsavedScreen(dirty);', SAVE_BUTTON), 'Held.vue')).toEqual([]);
    expect(unheldSaves(component('const s = useSettingsForm<A, B, C>(data, command, options);', SAVE_BUTTON), 'Form.vue')).toEqual([]);
    expect(unheldSaves(component('', '  <FormModal v-model:open="open">', SAVE_BUTTON, '  </FormModal>'), 'Window.vue')).toEqual([]);
    expect(unheldSaves(component('', '  <ion-modal :is-open="open">', SAVE_BUTTON, '  </ion-modal>'), 'Sheet.vue')).toEqual([]);
    expect(unheldSaves(component('', '  <NameModal', "    :submit-label=\"t('base.files.save')\"", '  />'), 'Name.vue')).toEqual([]);
    expect(unheldSaves(component('', "  <ion-button>{{ $t('combo.saved') }}</ion-button>"), 'Saved.vue')).toEqual([]);
    expect(unheldSaves("const label = t('tax.settings.save');", 'labels.ts')).toEqual([]);
    expect(unheldSaves(component('', "  <TopbarButton :label=\"t('reports.notebook.save')\" />"), 'Kept.vue')).toEqual([]);
  });

  it('every «Save» that loses nothing is still painted somewhere', async () => {
    for (const key of Object.keys(LOSES_NOTHING)) {
      const painted = await findingsByApp(hubFrontends({ ui: true }), (text, name) => (name.endsWith('.vue') && text.includes(`t('${key}')`) ? [1] : []));
      expect(Object.keys(painted), key).not.toEqual([]);
    }
  }, NO_CLOCK);

  it('none is left in base, the apps or @erplora/ui', async () => {
    const found = await findingsByApp(hubFrontends({ ui: true }), unheldSaves);
    expect(found, HOLD_IT).toEqual({});
  }, NO_CLOCK);
});
