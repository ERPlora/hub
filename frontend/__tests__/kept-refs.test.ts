// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { keptRefs } from './kept-refs';

const PAGE = 'apps/x/frontend/pages/SheetPage.vue';

/** A reader of the hub that knows `files`, by their path from the hub. */
const readerOf =
  (files: Record<string, string>) =>
  (path: string): string | undefined =>
    files[path];

/** A composable that keeps a sheet's reasons in a ref, handed back by a helper of the same module and then by the
 *  composable the page uses, under an object of its own: the quote sheet's `actions.problems` (hub#3322). */
const ACTIONS =
  "function useSave() {\n  const problems = shallowRef({});\n  const busy = shallowRef(false);\n  return { problems, busy };\n}\n\nexport function useActions() {\n  const sheet = useSave();\n  const label = 'Save';\n  return { problems: sheet.problems, label };\n}\n";
const SHEET = "import { useActions } from './useActions';\n\nexport function useSheet() {\n  const actions = useActions();\n  const draft = {};\n  return { actions, draft };\n}\n";
/** The same reasons handed through `useRefusal`, which takes each away once corrected: no ref is kept. */
const TOLD =
  "import { useRefusal } from '@erplora/ui/components';\n\nexport function useActions() {\n  const refused = shallowRef({});\n  const said = useRefusal(() => ({ message: 'x', fields: refused.value }));\n  return { problems: said.fieldErrors };\n}\n";

const FILES = {
  'apps/x/frontend/composables/useActions.ts': ACTIONS,
  'apps/x/frontend/composables/useSheet.ts': SHEET,
  'apps/x/frontend/composables/useTold.ts': TOLD,
};
const keptBy = (script: string): string[] => [...keptRefs(PAGE, script, readerOf(FILES))].sort();

describe('keptRefs: the refs a form keeps, followed through the composables of the hub that hand them back (hub#3322)', () => {
  it('takes the refs the script declares itself', () => {
    expect(keptBy("const wrong = shallowRef('');\nconst rows = ref([]);\nconst total = computed(() => 1);")).toEqual(['rows', 'wrong']);
  });

  it('follows a ref through two composables and an object of the page’s own, to the path the page reads it by', () => {
    const script = "import { useSheet } from '../composables/useSheet';\nconst { actions, draft } = useSheet();";
    expect(keptBy(script)).toEqual(['actions.problems']);
  });

  it('follows it taken whole, taken apart under another name, and given another name by the page', () => {
    const whole = "import { useActions } from '../composables/useActions';\nconst actions = useActions();";
    const apart = "import { useActions } from '../composables/useActions';\nconst { problems: said, label } = useActions();";
    const alias = "import { useSheet } from '../composables/useSheet';\nconst { actions } = useSheet();\nconst problems = actions.problems;";
    expect([keptBy(whole), keptBy(apart), keptBy(alias)]).toEqual([['actions.problems'], ['said'], ['actions.problems', 'problems']]);
  });

  it('follows a ref handed back under a comment that says what it is, with commas and an apostrophe in it', () => {
    const noted =
      "export function useNoted() {\n  const problems = shallowRef({});\n  return {\n    /** What each field still says, by `row-<uid>`, `lines` and the command's fields. */\n    problems,\n    // The button's label, as it is.\n    label: 'Save',\n  };\n}\n";
    const script = "import { useNoted } from '../composables/useNoted';\nconst actions = useNoted();";
    expect([...keptRefs(PAGE, script, readerOf({ 'apps/x/frontend/composables/useNoted.ts': noted }))]).toEqual(['actions.problems']);
  });

  it('keeps nothing that useRefusal hands back, nor what a module outside the hub hands', () => {
    const told = "import { useActions } from '../composables/useTold';\nconst { problems } = useActions();";
    const outside = "import { useThing } from '@erplora/ui/components';\nconst { problems } = useThing();";
    expect([keptBy(told), keptBy(outside)]).toEqual([[], []]);
  });

  it('stops at a module it cannot read and at one that imports itself back', () => {
    const loop = "import { useLoop } from './useLoop';\n\nexport function useLoop() {\n  const again = useLoop();\n  return { again };\n}\n";
    const files = { 'apps/x/frontend/composables/useLoop.ts': loop };
    const script = "import { useLoop } from '../composables/useLoop';\nimport { useGone } from '../composables/useGone';\nconst a = useLoop();\nconst b = useGone();";
    expect([...keptRefs(PAGE, script, readerOf(files))]).toEqual([]);
  });
});
