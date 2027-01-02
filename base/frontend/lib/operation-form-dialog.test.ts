// `useOperationFormDialog`: a form window that paints the model of its operation starts, each time it opens, from what
// `start` gives with the rules of that model (a blank record, or the record it edits), also when it opened before its
// form arrived or another record came while it was open; and Back asks «Discard changes?» only once something changed
// since it opened.
import { configureOperationForms, type OperationFormField, type OperationFormModel } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Ref, ref } from 'vue';

import { formsOfTheScreens } from '../../../frontend/__tests__/operation-forms';
import { flush, mountBase } from '../__tests__/mount-base';
import { type OperationFormDialog, useOperationFormDialog } from './operation-form-dialog';
import { unsavedChangesIn } from './system-back';

function field(name: string, said: Partial<OperationFormField> = {}): OperationFormField {
  return {
    name,
    label: name,
    kind: 'text',
    required: false,
    min_length: null,
    max_length: null,
    minimum: null,
    maximum: null,
    options: [],
    placeholder: '',
    default: null,
    hint: '',
    search: null,
    ...said,
  };
}

const MODEL: OperationFormModel = {
  operation: 'test.thing.create',
  fields: [field('name', { required: true }), field('active', { kind: 'switch', default: true })],
};
const EDIT: OperationFormModel = { operation: 'test.thing.update', fields: [field('name', { min_length: 1 }), field('active', { kind: 'switch' })] };

afterEach(() => {
  formsOfTheScreens();
  document.body.innerHTML = '';
});

interface Opened {
  dialog: OperationFormDialog;
  open: Ref<boolean>;
  record: Ref<{ name: string } | null>;
  onOpen: ReturnType<typeof vi.fn>;
  overlay: HTMLElement;
  held: Ref<string[]>;
}

async function setup(model: Promise<OperationFormModel> = Promise.resolve(MODEL), edit?: string): Promise<Opened> {
  const load = vi.fn((_client: unknown, operation: string) => (operation === EDIT.operation ? Promise.resolve(EDIT) : model));
  configureOperationForms({ load });
  const overlay = document.body.appendChild(document.createElement('div'));
  overlay.appendChild(document.createElement('div')).setAttribute('data-testid', 'thing-form');
  const open = ref(false);
  const record = ref<{ name: string } | null>(null);
  const onOpen = vi.fn();
  const held = ref<string[]>([]);
  let dialog!: OperationFormDialog;
  const Window = defineComponent({
    setup() {
      dialog = useOperationFormDialog({
        create: 'test.thing.create',
        edit,
        open,
        inside: 'thing-form',
        start: (rules) => (record.value ? { name: record.value.name, active: false } : rules.blank()),
        record: () => record.value,
        onOpen,
        held: () => held.value,
      });
      return () => h('p');
    },
  });
  await mountBase(Window);
  await flush();
  return { dialog, open, record, onOpen, overlay, held };
}

describe('useOperationFormDialog', () => {
  it('opens with what start gives from the rules of its form, and starts again each time it opens', async () => {
    const { dialog, open, onOpen } = await setup();
    open.value = true;
    await flush();
    expect(dialog.values.value).toEqual({ name: '', active: true });
    expect(dialog.form.rules.value.required('name')).toBe(true);
    dialog.values.value = { name: 'Typed', active: true };
    open.value = false;
    await flush();
    open.value = true;
    await flush();
    expect(dialog.values.value).toEqual({ name: '', active: true });
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('opened before its form arrived, starts from it once it comes', async () => {
    let arrive!: (model: OperationFormModel) => void;
    const { dialog, open } = await setup(new Promise((resolve) => (arrive = resolve)));
    open.value = true;
    await flush();
    arrive(MODEL);
    await flush();
    expect(dialog.values.value).toEqual({ name: '', active: true });
  });

  it('starts again from another record that comes while it is open', async () => {
    const { dialog, open, record } = await setup();
    open.value = true;
    await flush();
    record.value = { name: 'Regulars' };
    await flush();
    expect(dialog.values.value).toEqual({ name: 'Regulars', active: false });
  });

  it('paints the form of the edit for a record that exists, both read as the page mounts', async () => {
    const { dialog, open, record } = await setup(Promise.resolve(MODEL), EDIT.operation);
    expect(dialog.form.model.value?.operation).toBe('test.thing.create');
    record.value = { name: 'Regulars' };
    open.value = true;
    await flush();
    expect(dialog.form.model.value?.operation).toBe('test.thing.update');
    expect([dialog.form.rules.value.required('name'), dialog.form.rules.value.minLength('name')]).toEqual([false, 1]);
    expect(dialog.created.rules.value.blank()).toEqual({ name: '', active: true });
    record.value = null;
    await flush();
    expect(dialog.values.value).toEqual({ name: '', active: true });
  });

  it('holds Back only once something changed since it opened', async () => {
    const { dialog, open, overlay } = await setup();
    open.value = true;
    await flush();
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    dialog.values.value = { ...dialog.values.value, name: 'Typed' };
    await flush();
    expect(unsavedChangesIn(overlay)).toBeDefined();
    await expect(Promise.race([dialog.canDismiss(), flush().then(() => 'asked')])).resolves.toBe('asked');
  });

  it('holds Back too once what else the window holds changed since it opened', async () => {
    const { open, overlay, held } = await setup();
    open.value = true;
    await flush();
    held.value = ['p1'];
    await flush();
    expect(unsavedChangesIn(overlay)).toBeDefined();
    held.value = [];
    await flush();
    expect(unsavedChangesIn(overlay)).toBeUndefined();
  });
});
