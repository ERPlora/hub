// A screen that stays open after «Save» never sweeps away what is typed while the server answers. `useSettingsForm`
// (@erplora/ui/components) already keeps it, so a form built on it needs nothing else; a component that holds its screen
// by itself (`useUnsavedScreen`) proves it with `itKeepsWhatIsTypedWhileSaving` in a test beside it, or is listed in
// ENDS_WITH_THE_SAVE with what the save ends. The list only shrinks.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { NO_CLOCK } from '../../vitest.load';
import { findingsByApp, HUB, hubFrontends, linesWhere } from './__tests__/frontend-sources';

const PROVE_IT =
  'build the form on useSettingsForm, or keep what is typed while the save is on its way and prove it with itKeepsWhatIsTypedWhileSaving in a test beside the component';

const ENDS_WITH_THE_SAVE: Record<string, string> = {
  'apps/combo/frontend/components/CourseCard.vue': 'the choice is added or changed and its form empties for the next one',
  'apps/combo/frontend/components/CourseForm.vue': 'the course is added and the form empties, or its edit closes',
  'apps/customer/frontend/components/HealthPanel.vue': 'the form closes',
  'apps/customer/frontend/pages/CustomerDetailPage.vue': 'the edit closes',
  'apps/demo/frontend/components/ItemForm.vue': 'its pages leave',
  'apps/email_inbox/frontend/pages/InboxPage.vue': 'a draft saves itself; what is sent closes',
  'apps/flow/frontend/components/SecretsBox.vue': 'the secret is kept and its two fields empty',
  'apps/invoice/frontend/pages/InvoiceSheetPage.vue': 'the invoice is issued',
  'apps/invoice/frontend/pages/QuoteSheetPage.vue': 'hub#4350: the sheet of a quote does not keep it yet',
  'apps/sales_order/frontend/components/OrderPanel.vue': 'the order is put down and a new one starts',
  'apps/sales_order/frontend/pages/NewOrderPage.vue': 'the order is put down and a new one starts',
  'base/frontend/components/DevicesCard.vue': 'the name’s field closes',
  'base/frontend/pages/PersonPage.vue': 'the badge is given and its field empties',
  'base/frontend/pages/ProfilePage.vue': 'the PIN is set and its fields empty; the details are a settings form',
};

const holdsByItself = (text: string, name: string): number[] =>
  name.endsWith('.vue')
    ? linesWhere(text, name, (node) => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'useUnsavedScreen').slice(0, 1)
    : [];

/** The tests of `component` among `files`: `IssuerPage.vue` → `IssuerPage.test.ts`, `IssuerPage.<what>.test.ts`. */
const testsOf = (component: string, files: string[]): string[] =>
  files.filter((file) => file.startsWith(component.replace(/vue$/, '')) && file.endsWith('.test.ts'));

const proves = (test: string): boolean => /\bitKeepsWhatIsTypedWhileSaving\(/.test(test);

function proven(component: string): boolean {
  const folder = join(HUB, dirname(component));
  return testsOf(basename(component), readdirSync(folder)).some((file) => proves(readFileSync(join(folder, file), 'utf8')));
}

async function holders(): Promise<string[]> {
  const found = await findingsByApp(hubFrontends({ ui: false }), holdsByItself);
  return Object.values(found).flat().map((where) => where.replace(/:\d+$/, ''));
}

describe('guardrail: a screen that stays open after «Save» keeps what is typed while it saves', () => {
  it('knows a component that holds its screen by itself, and a test that proves it', () => {
    const vue = (script: string) => `<script setup lang="ts">\n${script}\n</script>`;
    expect(holdsByItself(vue('useUnsavedScreen(dirty);'), 'Page.vue')).toEqual([2]);
    expect(holdsByItself(vue('const s = useSettingsForm(data, command, {});'), 'Page.vue')).toEqual([]);
    expect(holdsByItself(vue('// useUnsavedScreen(dirty)'), 'Page.vue')).toEqual([]);
    expect(testsOf('Page.vue', ['Page.vue', 'Page.test.ts', 'Page.saving.test.ts', 'PageList.test.ts'])).toEqual(['Page.test.ts', 'Page.saving.test.ts']);
    expect(proves('  itKeepsWhatIsTypedWhileSaving(async () => {')).toBe(true);
    expect(proves("import { itKeepsWhatIsTypedWhileSaving } from './typed-while-saving';")).toBe(false);
  });

  it('every one proves it, but those whose save ends what was being written', async () => {
    const unproven = (await holders()).filter((file) => !(file in ENDS_WITH_THE_SAVE) && !proven(file));
    expect(unproven, PROVE_IT).toEqual([]);
  }, NO_CLOCK);

  it('the list names no component that no longer holds its screen by itself', async () => {
    const all = await holders();
    expect(Object.keys(ENDS_WITH_THE_SAVE).filter((file) => !all.includes(file))).toEqual([]);
  }, NO_CLOCK);
});
