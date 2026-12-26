// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { silentRowActions } from './row-action-answers';

const PAGE = 'apps/x/frontend/pages/NotesPage.vue';
const TOAST = "import { toastError, toastSuccess } from '@erplora/ui/shell';";
const COMMAND = "const activate = useCommand('x.note.activate');";
const LIST = '<DataTable @action="onAction" />';

const component = (script: string, template: string): string => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n<div>${template}</div>\n</template>\n`;

/** What the guard finds in the list `script` and `template` make, among the other files of the hub it uses. */
function found(script: string, template = LIST, files: Record<string, string> = {}): string[] {
  const all: Record<string, string> = { ...files, [PAGE]: component(script, template) };
  return silentRowActions(PAGE, (path) => all[path]).map((finding) => finding.replace(`${PAGE}#`, ''));
}

/** `onAction` that runs `body` over the row pressed. */
const acting = (body: string, more = ''): string => `${TOAST}\n${COMMAND}\n${more}\nasync function onAction({ row }) {\n${body}\n}`;

describe('silentRowActions: a row action that goes through and says nothing', () => {
  it('sees one that only runs its command, or that only says its refusal', () => {
    expect(found(acting('await activate.run({ id: row.id });'))).toEqual(['x.note.activate']);
    expect(found(acting('try { await activate.run({ id: row.id }); } catch (e) { toastError(e.message); }'))).toEqual(['x.note.activate']);
  });

  it('is content with a toast after it, in the same function or in the one that waits for it', () => {
    expect(found(acting("await activate.run({ id: row.id });\ntoastSuccess('Done');"))).toEqual([]);
    expect(found(acting("await activate.run({ id: row.id }).then(() => toastSuccess('Done'));"))).toEqual([]);
    const waits = 'async function run(row) {\n  await activate.run({ id: row.id });\n}';
    expect(found(acting("await run(row);\ntoastSuccess('Done');", waits))).toEqual([]);
    expect(found(acting("void run(row);\ntoastSuccess('Sent');", waits))).toEqual(['x.note.activate']);
  });

  it('is not content with what another action of the row says', () => {
    const body = "if (id === 'activate') {\n  await activate.run({ id: row.id });\n  return;\n}\ntoastSuccess('Copied');";
    expect(found(acting(body))).toEqual(['x.note.activate']);
  });

  it('is content with another screen or window that opens once it goes through', () => {
    expect(found(acting("await activate.run({ id: row.id });\nrouter.push('/x');", 'const router = useRouter();'))).toEqual([]);
    expect(found(acting('await activate.run({ id: row.id });\nsecretOpen.value = true;', 'const secretOpen = ref(false);'))).toEqual([]);
  });

  it('leaves out one that takes the row away', () => {
    expect(found(acting('await activate.run({ id: row.id });').replace('x.note.activate', 'x.note.delete'))).toEqual([]);
  });
});

describe('silentRowActions: through what the list is made of', () => {
  const composable = (said: string): Record<string, string> => ({
    'apps/x/frontend/composables/useNote.ts': `${TOAST}\nexport function useNote(command) {\n  async function activate(row) {\n    await command.run({ id: row.id });\n    ${said}\n  }\n  return { activate };\n}`,
  });
  const HANDED = `import { useNote } from '../composables/useNote';\n${COMMAND}\nconst note = useNote(activate);\nfunction onAction({ row }) {\n  void note.activate(row);\n}`;

  it('follows the composable that runs the command, named where the list hands it over', () => {
    expect(found(HANDED, LIST, composable(''))).toEqual(['x.note.activate']);
    expect(found(HANDED, LIST, composable("toastSuccess('Done');"))).toEqual([]);
  });

  it('follows the question of the page and the one of a dialog of its own', () => {
    const asks = `${TOAST}\n${COMMAND}\nconst open = ref(false);\nasync function confirm() {\n  await activate.run({ id: '1' });\n  open.value = false;\n}`;
    expect(found(asks, '<DataTable @action="open = true" /><ConfirmDialog v-model:open="open" @confirm="confirm" />')).toEqual(['x.note.activate']);
    const page = "import NoteConfirm from '../components/NoteConfirm.vue';";
    const list = '<DataTable @action="open = true" /><NoteConfirm v-model:open="open" @done="done" />';
    const dialog = (after: string) => ({ 'apps/x/frontend/components/NoteConfirm.vue': component(asks.replace('open.value = false;', after), '<ConfirmDialog @confirm="confirm" />') });
    expect(found(page, list, dialog(''))).toEqual(['x.note.activate']);
    expect(found(page, list, dialog("toastSuccess('Done');"))).toEqual([]);
    const listens = `${page}\n${TOAST}\nfunction done() {\n  toastSuccess('Done');\n}`;
    expect(found(listens, list, dialog("emit('done');"))).toEqual([]);
    expect(found(listens.replace("toastSuccess('Done');", ''), list, dialog("emit('done');"))).toEqual(['x.note.activate']);
  });

  it('reads nothing where no list has row actions', () => {
    expect(found(acting('await activate.run({ id: row.id });'), '<DataTable />')).toEqual([]);
  });
});
