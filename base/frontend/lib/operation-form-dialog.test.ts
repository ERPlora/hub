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
}

async function setup(model: Promise<OperationFormModel> = Promise.resolve(MODEL)): Promise<Opened> {
  configureOperationForms({ load: () => model });
  const overlay = document.body.appendChild(document.createElement('div'));
  overlay.appendChild(document.createElement('div')).setAttribute('data-testid', 'thing-form');
  const open = ref(false);
  const record = ref<{ name: string } | null>(null);
  const onOpen = vi.fn();
  let dialog!: OperationFormDialog;
  const Window = defineComponent({
    setup() {
      dialog = useOperationFormDialog({
        operation: 'test.thing.create',
        open,
        inside: 'thing-form',
        start: (rules) => (record.value ? { name: record.value.name, active: false } : rules.blank()),
        record: () => record.value,
        onOpen,
      });
      return () => h('p');
    },
  });
  await mountBase(Window);
  await flush();
  return { dialog, open, record, onOpen, overlay };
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
});
