// MODIFIER-F02, F03 and F05: «New group» asks for the old screen's Name, «Kitchen ticket name», «Minimum» and
// «Maximum», each with what its 0 means under it, plus «An option can be chosen more than once», Order and «Applies
// to» (its categories and products), with «Create»; Edit opens «Editing group — {name}» with «Save», which sends only
// what changed. The group is saved first and then, when the marks changed, what it applies to. A refusal goes under
// its field (a taken name, a maximum below the minimum) and what was typed stays.
import { afterEach, describe, expect, it } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { formsOfTheScreens } from '../../../../frontend/__tests__/operation-forms';
import type { GroupOut } from '../operations';
import { CATALOG, FREE } from '../__tests__/link-catalog';
import { click, ionChecked, ionValue, mountModifier, settle } from '../__tests__/mount-modifier';
import GroupFormModal from './GroupFormModal.vue';

type Control = HTMLElement & {
  label?: string;
  value?: unknown;
  checked?: boolean;
  errorText?: string;
  helperText?: string;
  disabled?: boolean;
  maxlength?: number;
};

afterEach(() => formsOfTheScreens());

const SAUCES: GroupOut = {
  id: 'g1',
  name: 'Sauces',
  kitchen_name: 'SAUCE',
  ticket_name: 'SAUCE',
  min_choices: 1,
  max_choices: 2,
  allow_repeat: false,
  is_required: true,
  choice_rule: 'Required (min. 1) · max. 2',
  sort_order: 3,
  option_count: 2,
  default_count: 0,
  link_count: 1,
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
};

/** A person types in a field: the keystroke's native `input` goes up the form, then Ionic says the value. */
async function typeIn(field: Element, value: string): Promise<void> {
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await ionValue(field, value, 'ionInput');
}

async function setup(group: GroupOut | null = null, locale: 'en' | 'es' = 'en', answers?: Answers) {
  const catalog = answers ?? { '/api/modifier/links/catalog': [200, group ? CATALOG : FREE] };
  const m = await mountModifier(GroupFormModal, { props: { open: false, group }, locale, answers: catalog });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`modifier-group-form-${name}`) as Control;
  const save = () => m.inDoc('modifier-group-form-submit') as Control;
  const posts = () => m.sent().filter((call) => call.method === 'POST');
  return { ...m, field, save, posts };
}

describe('GroupFormModal: New group', () => {
  it('asks for the old screen’s fields, plus repeat and order', async () => {
    const s = await setup();
    expect(s.inDoc('modifier-group-form')?.getAttribute('aria-label')).toBe('New group');
    expect(['name', 'kitchen_name', 'min_choices', 'max_choices', 'sort_order'].map((name) => s.field(name).label)).toEqual([
      'Name',
      'Kitchen ticket name',
      'Minimum',
      'Maximum',
      'Order',
    ]);
    expect(['kitchen_name', 'min_choices', 'max_choices'].map((name) => s.field(name).helperText)).toEqual([
      'Empty: the kitchen reads the name.',
      '0, optional; 1 or more, required.',
      '0, no ceiling.',
    ]);
    expect(s.field('allow_repeat').textContent).toContain('An option can be chosen more than once');
    expect([s.field('min_choices').value, s.field('max_choices').value, s.field('sort_order').value]).toEqual(['0', '0', '0']);
    expect(s.save().textContent).toContain('Create');
    expect(await markedOnPress(s.save())).toEqual(['name']);
  });

  it('sends modifier.group.create with what was typed, and closes', async () => {
    const s = await setup();
    s.answer(201, SAUCES);
    await ionValue(s.field('name'), ' Sauces ', 'ionInput');
    await ionValue(s.field('kitchen_name'), 'SAUCE', 'ionInput');
    await ionValue(s.field('min_choices'), '1', 'ionInput');
    await ionValue(s.field('max_choices'), '2', 'ionInput');
    await ionChecked(s.field('allow_repeat'), true);
    await ionValue(s.field('sort_order'), '3', 'ionInput');
    await click(s.save());
    expect(s.posts()).toEqual([
      {
        method: 'POST',
        path: '/api/modifier/groups',
        query: {},
        body: { name: 'Sauces', kitchen_name: 'SAUCE', min_choices: 1, max_choices: 2, allow_repeat: true, sort_order: 3 },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    // Ionic paints the window while it leaves: still «New group» with «Create», never «Editing group — Sauces» (hub#4973).
    const leave = leaveOf('modifier-group-form');
    expect([leave?.leaving.title, leave?.leaving.buttons.at(-1)]).toEqual([['New group'], 'Create']);
    expect(leave?.leaving).toEqual(leave?.pressed);
  });

  it('a refusal goes under its field, and what was typed stays', async () => {
    const s = await setup();
    const message = 'The maximum cannot be below the minimum (0 = no ceiling).';
    s.answer(422, { error: { code: 'invalid_payload', message, fields: { max_choices: message } } });
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    await ionValue(s.field('min_choices'), '3', 'ionInput');
    await ionValue(s.field('max_choices'), '1', 'ionInput');
    await click(s.save());
    expect(s.field('max_choices').errorText).toBe(message);
    expect(s.field('name').value).toBe('Sauces');
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('the maximum’s «below the minimum» goes when the minimum is corrected, and the other reasons stay', async () => {
    const s = await setup();
    const below = 'The maximum cannot be below the minimum (0 = no ceiling).';
    s.answer(422, { error: { code: 'invalid_payload', message: below, fields: { max_choices: below, name: 'Taken.' } } });
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    await ionValue(s.field('min_choices'), '2', 'ionInput');
    await ionValue(s.field('max_choices'), '1', 'ionInput');
    await click(s.save());
    expect(s.field('max_choices').errorText).toBe(below);

    await typeIn(s.field('min_choices'), '1');

    expect([s.field('max_choices').errorText ?? '', s.field('name').errorText]).toEqual(['', 'Taken.']);
  });

  it('a number that is not whole is sent as typed, for the server to say why', async () => {
    const s = await setup();
    s.answer(422, { error: { code: 'invalid_payload', message: 'x', fields: { min_choices: 'Enter a whole number.' } } });
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    await ionValue(s.field('min_choices'), '1.5', 'ionInput');
    await click(s.save());
    expect((s.posts()[0].body as Record<string, unknown>).min_choices).toBe('1.5');
    expect(s.field('min_choices').errorText).toBe('Enter a whole number.');
  });
});

describe('GroupFormModal: the fields of its operation’s model', () => {
  it('each field is named, limited and explained as the server describes it', async () => {
    formsOfTheScreens({
      'modifier.group.create': (form) => ({
        ...form,
        fields: form.fields.map((field) => (field.name === 'name' ? { ...field, label: 'Title', max_length: 80, hint: 'As the till says it.' } : field)),
      }),
    });
    const s = await setup();
    expect([s.field('name').label, s.field('name').maxlength, s.field('name').helperText]).toEqual(['Title', 80, 'As the till says it.']);
    expect(s.field('kitchen_name').maxlength).toBe(255);
  });

  it('editing paints the model of the update, where nothing but a name it sends is required', async () => {
    const s = await setup(SAUCES);
    await ionValue(s.field('name'), '', 'ionInput');
    expect(await markedOnPress(s.save())).toEqual(['name']);
    expect(s.posts()).toEqual([]);
  });

  it('an emptied number is sent as a new group starts it, 0', async () => {
    const s = await setup(SAUCES);
    s.answer(200, { ...SAUCES, min_choices: 0 });
    await ionValue(s.field('min_choices'), '', 'ionInput');
    await ionValue(s.field('sort_order'), '', 'ionInput');
    await click(s.save());
    expect(s.posts().map((call) => call.body)).toEqual([{ id: 'g1', min_choices: 0, sort_order: 0 }]);
  });
});

describe('GroupFormModal: Editing group — {name}', () => {
  it('is named after the group, loaded, and saves only what changed', async () => {
    const s = await setup(SAUCES);
    expect(s.inDoc('modifier-group-form')?.getAttribute('aria-label')).toBe('Editing group — Sauces');
    expect([s.field('name').value, s.field('kitchen_name').value, s.field('min_choices').value, s.field('max_choices').value]).toEqual([
      'Sauces',
      'SAUCE',
      '1',
      '2',
    ]);
    expect(s.save().textContent).toContain('Save');
    s.answer(200, { ...SAUCES, max_choices: 0 });
    await ionValue(s.field('max_choices'), '0', 'ionInput');
    await click(s.save());
    expect(s.posts()).toEqual([{ method: 'POST', path: '/api/modifier/groups/update', query: {}, body: { id: 'g1', max_choices: 0 } }]);
  });

  it('the minimum’s «below the minimum» goes when the maximum is corrected', async () => {
    const s = await setup(SAUCES);
    const below = 'The maximum cannot be below the minimum (0 = no ceiling).';
    s.answer(422, { error: { code: 'invalid_field', message: below, fields: { min_choices: below } } });
    await ionValue(s.field('min_choices'), '3', 'ionInput');
    await click(s.save());
    expect(s.field('min_choices').errorText).toBe(below);

    await typeIn(s.field('max_choices'), '3');

    expect(s.field('min_choices').errorText ?? '').toBe('');
  });

  it('speaks Spanish', async () => {
    const s = await setup(SAUCES, 'es');
    expect(s.inDoc('modifier-group-form')?.getAttribute('aria-label')).toBe('Editando grupo — Sauces');
    expect([s.field('min_choices').label, s.field('min_choices').helperText]).toEqual(['Mínimo', '0, opcional; 1 o más, obligatorio.']);
    expect([s.field('max_choices').label, s.field('max_choices').helperText]).toEqual(['Máximo', '0, sin techo.']);
    expect(s.field('allow_repeat').textContent).toContain('Se puede repetir una opción');
  });
});

const GONE = { error: { code: 'not_found', message: 'This product does not exist in this hub.' } };

describe('GroupFormModal: Applies to (MODIFIER-F05)', () => {
  it('a new group reads the catalog for no group, under the group’s fields', async () => {
    const s = await setup();
    expect(s.sent()).toEqual([{ method: 'GET', path: '/api/modifier/links/catalog', query: {}, body: undefined }]);
    expect(s.inDoc('modifier-group-form-applies')?.textContent).toContain('Applies to');
  });

  it('creates the group, then applies it to what was marked, and closes', async () => {
    const s = await setup(null, 'en', {
      '/api/modifier/links/catalog': [200, FREE],
      '/api/modifier/groups': [201, SAUCES],
      '/api/modifier/links/replace': [200, SAUCES],
    });
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    await ionValue(s.field('categories'), ['c2']);
    await ionValue(s.field('products'), ['p1']);
    await click(s.save());
    expect(s.posts().map((call) => [call.path, call.body])).toEqual([
      ['/api/modifier/groups', { name: 'Sauces', kitchen_name: '', min_choices: 0, max_choices: 0, allow_repeat: false, sort_order: 0 }],
      ['/api/modifier/links/replace', { group_id: 'g1', category_ids: ['c2'], product_ids: ['p1'] }],
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('nothing marked, nothing applied: only the group is created', async () => {
    const s = await setup(null, 'en', { '/api/modifier/links/catalog': [200, FREE], '/api/modifier/groups': [201, SAUCES] });
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    await click(s.save());
    expect(s.posts().map((call) => call.path)).toEqual(['/api/modifier/groups']);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('applying refused after creating: the form edits the new group and says why; saving again only applies', async () => {
    let tries = 0;
    const replace = () => Promise.resolve(++tries === 1 ? Response.json(GONE, { status: 404 }) : Response.json(SAUCES));
    const s = await setup(null, 'en', {
      '/api/modifier/links/catalog': [200, FREE],
      '/api/modifier/groups': [201, SAUCES],
      '/api/modifier/links/replace': replace,
    });
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    await ionValue(s.field('kitchen_name'), 'SAUCE', 'ionInput');
    await ionValue(s.field('min_choices'), '1', 'ionInput');
    await ionValue(s.field('max_choices'), '2', 'ionInput');
    await ionValue(s.field('sort_order'), '3', 'ionInput');
    await ionValue(s.field('products'), ['p1']);
    await click(s.save());
    expect(s.inDoc('modifier-group-form')?.getAttribute('aria-label')).toBe('Editing group — Sauces');
    expect(s.inDoc('modifier-group-form-error')?.textContent).toContain('This product does not exist in this hub.');
    expect(s.save().textContent).toContain('Save');
    expect(s.field('products').value).toEqual(['p1']);
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
    await click(s.save());
    expect(s.posts().map((call) => call.path)).toEqual(['/api/modifier/groups', '/api/modifier/links/replace', '/api/modifier/links/replace']);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('editing: the group’s marks come from its catalog; changing only them applies them and leaves the group', async () => {
    const s = await setup(SAUCES, 'en', { '/api/modifier/links/catalog': [200, CATALOG], '/api/modifier/links/replace': [200, SAUCES] });
    expect(s.sent()[0].query).toEqual({ group_id: 'g1' });
    expect([s.field('categories').value, s.field('products').value]).toEqual([['c1'], ['p2']]);
    await ionValue(s.field('products'), []);
    await click(s.save());
    expect(s.posts()).toEqual([
      { method: 'POST', path: '/api/modifier/links/replace', query: {}, body: { group_id: 'g1', category_ids: ['c1'], product_ids: [] } },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('editing both: the group first, then what it applies to', async () => {
    const s = await setup(SAUCES, 'en', {
      '/api/modifier/links/catalog': [200, CATALOG],
      '/api/modifier/groups/update': [200, { ...SAUCES, max_choices: 0 }],
      '/api/modifier/links/replace': [200, SAUCES],
    });
    await ionValue(s.field('max_choices'), '0', 'ionInput');
    await ionValue(s.field('categories'), ['c1', 'c2']);
    await click(s.save());
    expect(s.posts().map((call) => [call.path, call.body])).toEqual([
      ['/api/modifier/groups/update', { id: 'g1', max_choices: 0 }],
      ['/api/modifier/links/replace', { group_id: 'g1', category_ids: ['c1', 'c2'], product_ids: ['p2'] }],
    ]);
  });

  it('a catalog that could not be read says so, and the group is saved without touching what it applies to', async () => {
    const s = await setup(SAUCES, 'en', {
      '/api/modifier/links/catalog': [500, { error: { code: 'internal_error', message: 'Internal error' } }],
      '/api/modifier/groups/update': [200, { ...SAUCES, max_choices: 0 }],
    });
    expect(s.inDoc('modifier-group-form-applies-error')?.textContent).toContain('What it applies to could not be loaded.');
    await ionValue(s.field('max_choices'), '0', 'ionInput');
    await click(s.save());
    expect(s.posts().map((call) => call.path)).toEqual(['/api/modifier/groups/update']);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });
});

describe('GroupFormModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it('editing: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup(SAUCES);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('modifier-group-form'),
      change: () => ionChecked(s.field('allow_repeat'), !SAUCES.allow_repeat),
      restore: () => ionChecked(s.field('allow_repeat'), SAUCES.allow_repeat),
    });
  });

  it('what it applies to counts too: the marks it opened with close; a new mark asks', async () => {
    const s = await setup(SAUCES);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('modifier-group-form'),
      change: () => ionValue(s.field('products'), ['p1', 'p2']),
      restore: () => ionValue(s.field('products'), ['p2']),
    });
  });
});

describe('GroupFormModal: fields refused with the same words (hub#888)', () => {
  // A new group: Name, Kitchen ticket name, Minimum, Maximum and Order paint a refusal, each under its own key.
  itTellsTheCorrectedFieldApart(['name', 'kitchen_name', 'min_choices', 'max_choices', 'sort_order'], async (locale, refusal) => {
    const s = await setup(null, locale);
    await ionValue(s.field('name'), 'Sauces', 'ionInput');
    s.answer(422, refusal);
    return { field: s.field, send: () => click(s.save()), settle };
  }, 'max_choices');
});
