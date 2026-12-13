// A confirmation of what the person just did («Reservation of Ana seated», «Ticket sent to the printer again») is a
// toast (`toastSuccess`): it floats over the screen and leaves on its own without moving anything. Painted as a green
// notice above a list, it pushes the rows down while it shows and pulls them up when it goes — and a tablet that
// repeats a tap then lands the second tap on the row below, which changes a record nobody touched (hub#3616). This
// guard reads the template of every screen of base and of each app for a success notice placed before a DataTable.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { elements, propOf, templateRoot, type TemplateNode } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const FLOAT_IT =
  'say it with toastSuccess from @erplora/ui/shell: a green notice above a table moves its rows, and a repeated tap ' +
  'lands on the row below';

const isTable = (node: TemplateNode): boolean => node.tag === 'DataTable';
const isConfirmation = (node: TemplateNode): boolean => node.tag === 'InlineFeedback' && propOf(node, 'tone') === 'success';

/** The lines of the success notices of `text` (the file `name`) that sit before a table under the same parent. */
export function confirmationsAboveTables(text: string, name: string): number[] {
  if (!name.endsWith('.vue')) return [];
  const root = templateRoot(text, name);
  if (!root) return [];
  const lines = new Set<number>();
  for (const parent of elements(root)) {
    const children = (parent.children ?? []).filter((child) => child.type === 1);
    const table = children.findIndex((child) => [...elements(child)].some(isTable));
    if (table <= 0) continue;
    for (const before of children.slice(0, table)) {
      for (const node of elements(before)) if (isConfirmation(node)) lines.add(node.loc.start.line);
    }
  }
  return [...lines].sort((a, b) => a - b);
}

describe('guardrail: a confirmation floats as a toast, never as a notice that pushes a table', () => {
  const page = (...template: string[]) => ['<script setup lang="ts"></script>', '<template>', ...template, '</template>'].join('\n');

  it('finds a success notice before a table, also inside a box before it, and nothing else', () => {
    const above = page(
      '  <AppPage>',
      '    <InlineFeedback v-if="failed" tone="danger">{{ failed }}</InlineFeedback>',
      '    <InlineFeedback v-if="done" tone="success" dismissible>{{ done }}</InlineFeedback>',
      '    <div class="box">',
      '      <InlineFeedback v-if="erased" tone="success">Erased</InlineFeedback>',
      '    </div>',
      '    <DataTable :rows="rows" />',
      '  </AppPage>',
    );
    expect(confirmationsAboveTables(above, 'Above.vue')).toEqual([5, 7]);

    const wrapped = page('  <div>', '    <InlineFeedback tone="success">Saved</InlineFeedback>', '    <section><DataTable /></section>', '  </div>');
    expect(confirmationsAboveTables(wrapped, 'Wrapped.vue')).toEqual([4]);

    const fine = page(
      '  <AppPage>',
      '    <DataTable :rows="rows">',
      '      <template #empty><InlineFeedback tone="success">All done</InlineFeedback></template>',
      '    </DataTable>',
      '    <InlineFeedback tone="success">Below the table</InlineFeedback>',
      '    <InlineFeedback :tone="tone">Bound</InlineFeedback>',
      '  </AppPage>',
      '  <form><InlineFeedback v-if="saved" tone="success">Saved</InlineFeedback></form>',
    );
    expect(confirmationsAboveTables(fine, 'Fine.vue')).toEqual([]);
    expect(confirmationsAboveTables("const notice = '<InlineFeedback tone=\"success\" />';", 'notes.ts')).toEqual([]);
  });

  it('no screen of base or of an app paints one above a table', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), confirmationsAboveTables);
    expect(found, FLOAT_IT).toEqual({});
  }, NO_CLOCK);
});
