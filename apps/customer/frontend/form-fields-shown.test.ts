// A detail a Customers form asks for has to show somewhere else, or the form should not ask for it: a photo address
// that no screen paints, or a group colour that no list shows, is filled in for nothing. Each field of each form must
// be read by one of the screens that show that record: as a column of its list (`key: '<field>'`), as the order of a
// list (`sort: '<field>'`) or by reading the field (`.<field>`).
import { describe, expect, it } from 'vitest';

import forms from './__tests__/forms.json';
import { ESSENTIAL_FIELDS, MORE_FIELDS } from './lib/customerForm';

const sources = import.meta.glob(['./**/*.vue', '!./**/__tests__/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const CARD_FORM = './components/CustomerForm.vue';

/** Each form and the screens that show what it saves. */
const SHOWN_BY: Record<string, string[]> = {
  [CARD_FORM]: ['./components/CustomerFacts.vue', './pages/CustomerDetailPage.vue', './pages/CustomerListPage.vue'],
  './components/GroupFormModal.vue': ['./pages/GroupListPage.vue'],
  './components/TagFormModal.vue': ['./pages/TagListPage.vue', './components/MembershipEditor.vue'],
};

/** The windows on the shared FormModal; the one that wraps the card's form asks what that form asks. */
const windows = Object.keys(sources).filter((file) => /<FormModal\b/.test(sources[file]) && !/<CustomerForm\b/.test(sources[file]));

/** The fields of each operation's form, as the server describes them. */
const MODELS = (forms as Record<string, Record<string, { fields: { name: string }[] }>>).en;

/** The fields a form asks for: the card's, by the lists that build it; a window's, by the forms of the operations it
 *  paints (`create` and `edit`), and by the `name` FormModal hears of a control of its own. */
function askedBy(form: string): string[] {
  if (form === CARD_FORM) return [...ESSENTIAL_FIELDS, ...MORE_FIELDS];
  const source = sources[form];
  const operations = [...source.matchAll(/\b(?:create|edit): '([a-z_.]+)'/g)].map((match) => match[1]);
  const modelled = operations.flatMap((operation) => MODELS[operation]?.fields.map(({ name }) => name) ?? []);
  const own = [...source.matchAll(/\bname="([a-z_]+)"/g)].map((match) => match[1]);
  return [...new Set([...modelled, ...own])];
}

const readsField = (source: string, field: string): boolean =>
  new RegExp(`\\.${field}\\b|\\b(key|sort): '${field}'`).test(source);

describe('what a Customers form asks for shows on another screen', () => {
  it('every window of Customers is checked', () => {
    expect(windows.filter((file) => !(file in SHOWN_BY))).toEqual([]);
  });

  it('each field of each form is read by a screen that shows its record', () => {
    const unread = Object.entries(SHOWN_BY).flatMap(([form, screens]) =>
      askedBy(form)
        .filter((field) => !screens.some((screen) => readsField(sources[screen], field)))
        .map((field) => `${form}: ${field}`),
    );
    expect(unread).toEqual([]);
  });

  it('the check finds the fields of every form', () => {
    for (const form of Object.keys(SHOWN_BY)) expect(askedBy(form).length, form).toBeGreaterThan(0);
  });
});
