// `useOperationRules`: a window laid out by hand reads what the server judges each datum by from the model of the
// operation «Save» sends (the create's for a new record, the edit's for one that exists, both read as the page mounts);
// a new record starts as the model of the create starts it, also when the window opened before it arrived and nobody
// has touched it since; and it counts as ready, for «Discard changes?», once it is open with the model of what it sends.
import { configureOperationForms, type OperationFormField, type OperationFormModel, type OperationRules } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Ref, ref } from 'vue';

import { formsOfTheScreens } from '../../../frontend/__tests__/operation-forms';
import { flush, mountBase } from '../__tests__/mount-base';
import { type OperationRulesOfWindow, useOperationRules } from './operation-rules';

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

const CREATE: OperationFormModel = {
  operation: 'test.thing.create',
  fields: [field('name', { required: true, max_length: 80 }), field('priority', { kind: 'integer', default: 100 })],
};
const EDIT: OperationFormModel = { operation: 'test.thing.update', fields: [field('name', { min_length: 1, max_length: 90 })] };

interface Thing {
  name: string;
  priority: string;
}

afterEach(() => {
  formsOfTheScreens();
  document.body.innerHTML = '';
});

interface Window {
  window: OperationRulesOfWindow<Thing>;
  open: Ref<boolean>;
  record: Ref<Thing | null>;
}

const blank = (rules: OperationRules): Thing => ({ name: '', priority: String(rules.blank().priority ?? '') });

async function setup(create: Promise<OperationFormModel> = Promise.resolve(CREATE), edit?: string): Promise<Window> {
  configureOperationForms({ load: vi.fn((_client: unknown, operation: string) => (operation === EDIT.operation ? Promise.resolve(EDIT) : create)) });
  const open = ref(false);
  const record = ref<Thing | null>(null);
  let window!: OperationRulesOfWindow<Thing>;
  const Shown = defineComponent({
    setup() {
      window = useOperationRules({ create: 'test.thing.create', edit, open, record: () => record.value, blank });
      return () => h('p');
    },
  });
  await mountBase(Shown);
  await flush();
  return { window, open, record };
}

/** Opens the window as its own opening does: the record it edits, or a new one. */
async function opened({ window, open, record }: Window): Promise<void> {
  window.form.value = record.value ? { ...record.value } : window.blank();
  open.value = true;
  await flush();
}

describe('useOperationRules', () => {
  it('reads the rules of the create for a new record and those of the edit for one that exists', async () => {
    const s = await setup(Promise.resolve(CREATE), EDIT.operation);
    expect(s.window.rules.value.maxLength('name')).toBe(80);
    s.record.value = { name: 'Regulars', priority: '5' };
    await flush();
    expect(s.window.rules.value.maxLength('name')).toBe(90);
    expect(s.window.created.rules.value.maxLength('name')).toBe(80);
  });

  it('without an edit of its own, a record that exists reads the rules of the create', async () => {
    const s = await setup();
    s.record.value = { name: 'Regulars', priority: '5' };
    await flush();
    expect(s.window.rules.value.required('name')).toBe(true);
  });

  it('a new record opens as the model of the create starts it', async () => {
    const s = await setup();
    expect(s.window.blank()).toEqual({ name: '', priority: '100' });
    await opened(s);
    expect(s.window.form.value).toEqual({ name: '', priority: '100' });
  });

  it('opened before the model of the create arrived, an untouched new record starts again once it comes', async () => {
    let arrive!: (model: OperationFormModel) => void;
    const s = await setup(new Promise((resolve) => (arrive = resolve)));
    await opened(s);
    expect(s.window.form.value).toEqual({ name: '', priority: '' });
    arrive(CREATE);
    await flush();
    expect(s.window.form.value).toEqual({ name: '', priority: '100' });
  });

  it('what the person typed before the model arrived stays', async () => {
    let arrive!: (model: OperationFormModel) => void;
    const s = await setup(new Promise((resolve) => (arrive = resolve)));
    await opened(s);
    s.window.form.value = { name: 'Typed', priority: '' };
    arrive(CREATE);
    await flush();
    expect(s.window.form.value).toEqual({ name: 'Typed', priority: '' });
  });

  it('a record that exists is never started again when the model of the create arrives', async () => {
    let arrive!: (model: OperationFormModel) => void;
    const s = await setup(new Promise((resolve) => (arrive = resolve)));
    s.record.value = { name: 'Regulars', priority: '5' };
    await opened(s);
    arrive(CREATE);
    await flush();
    expect(s.window.form.value).toEqual({ name: 'Regulars', priority: '5' });
  });

  it('is ready once it is open with the model of what it sends', async () => {
    let arrive!: (model: OperationFormModel) => void;
    const s = await setup(new Promise((resolve) => (arrive = resolve)));
    expect(s.window.ready()).toBe(false);
    await opened(s);
    expect(s.window.ready()).toBe(false);
    arrive(CREATE);
    await flush();
    expect(s.window.ready()).toBe(true);
    s.open.value = false;
    expect(s.window.ready()).toBe(false);
  });
});
