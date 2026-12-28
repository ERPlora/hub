import { type ComponentPublicInstance, useTemplateRef } from 'vue';

/** FormModal takes a refusal away when it hears the field of that name change. A group of controls refused as one
 *  (a rule's tiers, a schedule's week, the customer chosen in her own search) has no such field: the window calls
 *  what this returns on each change the person makes to the group, and the group's element (`ref="<ref>"`, a
 *  `<fieldset name="<key>">` or the FieldGroup that paints one) says it with a native `input`, as a typed field does. */
export function useGroupChange(ref: string): () => void {
  const group = useTemplateRef<Element | ComponentPublicInstance>(ref);
  return () => {
    const element: Element | null | undefined = group.value instanceof Element ? group.value : group.value?.$el;
    element?.dispatchEvent(new Event('input', { bubbles: true }));
  };
}

/** A value written into a field from outside (a picked card, the server found for an address) is no keystroke, so the
 *  form does not hear it: the control named `name` inside `root` says it with a native `input`, as typing does, and
 *  FormModal takes that field's refusal away. */
export function tellFieldChanged(root: Element | null | undefined, name: string): void {
  const field = [...(root?.querySelectorAll('ion-input, ion-select') ?? [])].find((el) => (el as { name?: unknown }).name === name);
  field?.dispatchEvent(new Event('input', { bubbles: true }));
}
