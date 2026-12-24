// Why the server refused the draft, said on its fields. The draft also saves itself, and that must not move the page
// under whoever is typing: only a press of «Save» or «Publish» brings what is wrong into view.
import { bringMarkIntoView, type FormModalError, useFormRefusal } from '@erplora/ui/components';
import { nextTick, type Ref } from 'vue';

/** Resolves once `sections` have finished unfolding: until then their fields have no place to scroll to. */
async function unfolded(form: Element | null, sections: readonly string[]): Promise<void> {
  await nextTick();
  if (!form) return;
  const allOpen = () => sections.every((name) => form.querySelector(`[data-testid="website-section-${name}"].accordion-expanded`));
  if (allOpen()) return;
  await new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      if (!allOpen()) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(form, { attributeFilter: ['class'], subtree: true });
  });
}

export function useRefusedSave(
  form: Readonly<Ref<HTMLElement | null>>,
  error: Readonly<Ref<FormModalError | null>>,
  shown: { openSections: Ref<string[]>; view: Ref<'edit' | 'preview'> },
) {
  const { fieldErrors: fields, showsError } = useFormRefusal(form, error, { inView: () => null });

  /** After a refused press: shows the form, unfolds the sections with something wrong and goes to the first one. */
  async function showWhy(): Promise<void> {
    const wrong = Object.keys(fields.value).flatMap((path) => /^content\.(\w+)/.exec(path)?.[1] ?? []);
    const folded = [...new Set(wrong)].filter((name) => !shown.openSections.value.includes(name));
    shown.view.value = 'edit';
    if (folded.length > 0) {
      shown.openSections.value = [...shown.openSections.value, ...folded];
      await unfolded(form.value, folded);
    }
    await bringMarkIntoView(form.value, { reasons: Object.values(fields.value), message: error.value?.message });
  }

  return { fields, showsError, showWhy };
}
