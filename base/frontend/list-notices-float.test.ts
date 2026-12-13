// What a screen says about something the person just did — a confirmation («Reservation of Ana seated»), a refusal
// («Could not change the reservation») — is a toast: it floats over the screen and leaves without moving anything.
// Painted as a notice above a list, it pushes the rows down while it shows and pulls them up when the page takes it
// away, as it does when the next action starts — and a tablet that repeats a tap then lands the second tap on the row
// below, which changes a record nobody touched (hub#3616, hub#3630). This guard reads every screen of base and of each
// app for a notice before a DataTable that is a confirmation, or that shows on state the page itself sets: a `ref` it
// declares or a `.value` it assigns. A notice on what the server says (a list that could not load, an app turned off,
// a stream reconnecting) stays where it is.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { DIRECTIVE, elements, propOf, templateRoot, type TemplateNode } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FLOAT_IT =
  'say it with a toast from @erplora/ui/shell (toastSuccess, toastError…): a notice the page shows and takes away above ' +
  'a table moves its rows, and a repeated tap lands on the row below';

/** Screens left as they are, each with why. The list only shrinks. */
const KEPT: Record<string, string> = {
  'apps/verifactu/frontend/pages/ContingencyPage.vue': 'VeriFactu’s fiscal code is already validated: it changes only in its own reviewed work',
  'apps/verifactu/frontend/pages/RecoveryPage.vue': 'VeriFactu’s fiscal code is already validated: it changes only in its own reviewed work',
};

const IDENTIFIER = /(?<![.\w$])([A-Za-z_$][\w$]*)/g;

const isTable = (node: TemplateNode): boolean => node.tag === 'DataTable';

const shownWhen = (node: TemplateNode): string =>
  (node.props ?? []).find((prop) => prop.type === DIRECTIVE && (prop.name === 'if' || prop.name === 'else-if'))?.exp?.content ?? '';

/** Whether the page's own code sets `name`: it declares it as a `ref` or assigns its `.value`. */
function pageSets(code: string, name: string): boolean {
  const declared = new RegExp(`\\b(?:const|let)\\s+${name}\\s*=\\s*(?:shallowRef|ref)\\s*[<(]`);
  const assigned = new RegExp(`(?<![.\\w$])${name}\\.value\\s*=(?!=)`);
  return declared.test(code) || assigned.test(code);
}

function movesTheTable(notice: TemplateNode, code: string): boolean {
  if (propOf(notice, 'tone') === 'success') return true;
  return [...shownWhen(notice).matchAll(IDENTIFIER)].some(([, name]) => pageSets(code, name));
}

/** The lines of the notices of `text` (the file `name`) before a table under the same parent that a toast should say. */
export function noticesAboveTables(text: string, name: string): number[] {
  if (!name.endsWith('.vue')) return [];
  const root = templateRoot(text, name);
  if (!root) return [];
  const code = scriptBlocks(text, name)
    .map((block) => block.code)
    .join('\n');
  const lines = new Set<number>();
  for (const parent of elements(root)) {
    const children = (parent.children ?? []).filter((child) => child.type === 1);
    const table = children.findIndex((child) => [...elements(child)].some(isTable));
    if (table <= 0) continue;
    for (const before of children.slice(0, table)) {
      for (const node of elements(before)) {
        if (node.tag === 'InlineFeedback' && movesTheTable(node, code)) lines.add(node.loc.start.line);
      }
    }
  }
  return [...lines].sort((a, b) => a - b);
}

const unkept = (text: string, file: string): number[] =>
  Object.keys(KEPT).some((kept) => file.endsWith(kept)) ? [] : noticesAboveTables(text, file);

describe('guardrail: what a screen says about an action floats as a toast, never as a notice that pushes a table', () => {
  const page = (script: string, ...template: string[]) =>
    ['<script setup lang="ts">', script, '</script>', '<template>', ...template, '</template>'].join('\n');

  it('finds a confirmation, or a notice on state the page sets, before a table, also inside a box before it', () => {
    const script = [
      "const pageError = ref<string | null>(null);",
      'const rowError = activation.error;',
      'function clear(): void { rowError.value = null; }',
      "const { status, error } = useLive('x.list', {});",
      'const failed = computed(() => status.value === "error");',
      'const save = useCommand("x.save");',
      'function retry(): void { save.error.value = null; }',
    ].join('\n');
    const above = page(
      script,
      '  <AppPage>',
      '    <InlineFeedback v-if="pageError" tone="danger">{{ pageError }}</InlineFeedback>',
      '    <InlineFeedback v-if="status === \'reconnecting\'" tone="warning">Reconnecting</InlineFeedback>',
      '    <InlineFeedback v-if="failed" tone="danger">Could not load</InlineFeedback>',
      '    <InlineFeedback v-if="error?.code === \'app_inactive\'" tone="warning">{{ error.message }}</InlineFeedback>',
      '    <div class="box">',
      '      <InlineFeedback v-if="rowError" tone="danger">{{ rowError.message }}</InlineFeedback>',
      '      <InlineFeedback v-if="done" tone="success">Done</InlineFeedback>',
      '    </div>',
      '    <DataTable :rows="rows" />',
      '  </AppPage>',
    );
    expect(noticesAboveTables(above, 'Above.vue')).toEqual([12, 17, 18]);

    const wrapped = page(script, '  <div>', '    <InlineFeedback v-if="!pageError" tone="info">Fine</InlineFeedback>', '    <section><DataTable /></section>', '  </div>');
    expect(noticesAboveTables(wrapped, 'Wrapped.vue')).toEqual([12]);

    const fine = page(
      script,
      '  <AppPage>',
      '    <InlineFeedback v-if="failed" tone="danger">Could not load</InlineFeedback>',
      '    <DataTable :rows="rows">',
      '      <template #empty><InlineFeedback v-if="pageError" tone="danger">{{ pageError }}</InlineFeedback></template>',
      '    </DataTable>',
      '    <InlineFeedback v-if="pageError" tone="danger">Below the table</InlineFeedback>',
      '  </AppPage>',
      '  <form><InlineFeedback v-if="pageError" tone="danger">{{ pageError }}</InlineFeedback></form>',
    );
    expect(noticesAboveTables(fine, 'Fine.vue')).toEqual([]);
    expect(noticesAboveTables('const pageError = ref(null);', 'notes.ts')).toEqual([]);
  });

  it('no screen of base or of an app paints one above a table, outside the screens kept', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), unkept);
    expect(found, FLOAT_IT).toEqual({});
  }, NO_CLOCK);

  it('every screen kept still paints one, so the list only shrinks', () => {
    const hub = join(__dirname, '..', '..');
    const stale = Object.keys(KEPT).filter((file) => noticesAboveTables(readFileSync(join(hub, file), 'utf8'), file).length === 0);
    expect(stale, 'remove from KEPT what no longer paints one').toEqual([]);
  });
});
