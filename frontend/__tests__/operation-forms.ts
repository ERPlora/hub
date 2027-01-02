// The forms the screens are tested with, as their server describes them: each app's `frontend/__tests__/forms.json`,
// which a pytest of the app keeps equal to what the server answers. A screen under test reads its form from here, in
// the test's language, never from the test's network (vitest.setup.ts sets it for every file). A test that needs the
// server to describe a form otherwise changes it with `formsOfTheScreens({ <operation>: (form) => … })`, and puts the
// server's back with `formsOfTheScreens()`.
import { configureOperationForms } from '../../packages/ui/src/components/OperationForm/config';
import type { OperationFormField, OperationFormModel } from '../../packages/ui/src/components/OperationForm/types';

type Told = Record<string, Record<string, OperationFormModel>>;
type Changes = Record<string, (form: OperationFormModel) => OperationFormModel>;

const FILES = import.meta.glob<Told>('../../apps/*/frontend/__tests__/forms.json', { eager: true, import: 'default' });

const TOLD: Told = {};
for (const file of Object.values(FILES)) {
  for (const [language, forms] of Object.entries(file)) TOLD[language] = { ...TOLD[language], ...forms };
}

export function formsOfTheScreens(changes: Changes = {}): void {
  configureOperationForms({
    load: async (_client, operation, language) => {
      const form = TOLD[language]?.[operation];
      if (!form) throw new Error(`No form of ${operation} in ${language} to test with: add it to its app's frontend/__tests__/forms.json.`);
      return changes[operation]?.(structuredClone(form)) ?? form;
    },
  });
}

/** A change for `formsOfTheScreens`: the fields of the form named in `changes` take what each says. */
export const withFields =
  (changes: Record<string, Partial<OperationFormField>>) =>
  (form: OperationFormModel): OperationFormModel => ({ ...form, fields: form.fields.map((field) => ({ ...field, ...changes[field.name] })) });
