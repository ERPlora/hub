// «Add a course» at the foot of the builder (COMBO-F05): Course name, «Minimum picks», «Maximum picks»
// (1 and 1 to start; 0 is no limit) and «The same option may be picked more than once», with «Save». It
// becomes «Course · {name}» to edit one, with «Cancel», and sends only what changed. A missing name or a
// ceiling below the floor is said before sending; a name the menu already has comes back under Name.
import { describe, expect, it, vi } from 'vitest';

import { click, ionChecked, ionValue, mountCombo, settle } from '../__tests__/mount-combo';
import type { GroupOut } from '../../../../frontend/generated/operation-types/combo';
import CourseForm from './CourseForm.vue';

type Control = HTMLElement & { label?: string; value?: unknown; errorText?: string; helperText?: string; checked?: boolean };

const COURSE: GroupOut = {
  id: 'g1',
  combo_id: 'm1',
  name: 'Mains',
  min_choices: 1,
  max_choices: 2,
  allow_repeat: false,
  sort_order: 3,
  options: [],
};

async function setup(course: GroupOut | null = null, locale: 'en' | 'es' = 'en') {
  const m = await mountCombo(CourseForm, { props: { comboId: 'm1', course }, locale });
  await settle();
  const field = (name: string) => m.inDoc(`combo-course-form-${name}`) as Control;
  return { ...m, field };
}

describe('CourseForm', () => {
  it('asks for the course as the old builder did, one compulsory pick to start', async () => {
    const s = await setup();
    expect(s.field('title').textContent?.trim()).toBe('Add a course');
    expect([s.field('name').label, s.field('min').label, s.field('max').label]).toEqual(['Course name', 'Minimum picks', 'Maximum picks']);
    expect([s.field('min').value, s.field('max').value, s.field('repeat').checked]).toEqual(['1', '1', false]);
    expect(s.inDoc('combo-course-form-cancel')).toBeNull();
  });

  it('explains the minimum and the maximum under their own fields', async () => {
    const s = await setup();
    expect([s.field('min').helperText, s.field('max').helperText]).toEqual([
      '1 or more makes the course compulsory. 0 makes it optional. There is no separate switch.',
      '0 means no limit.',
    ]);
    expect(s.field('title').parentElement?.querySelectorAll('p')).toHaveLength(0);
  });

  it('adds the course to the menu and empties the form', async () => {
    const s = await setup();
    s.answer(201, COURSE);
    await ionValue(s.field('name'), ' Drinks ', 'ionInput');
    await ionValue(s.field('max'), '0', 'ionInput');
    await ionChecked(s.field('repeat'), true);
    await click(s.field('save'));
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/combo/groups',
        query: {},
        body: { combo_id: 'm1', name: 'Drinks', min_choices: 1, max_choices: 0, allow_repeat: true },
      },
    ]);
    expect(s.field('name').value).toBe('');
  });

  it('says what is missing before sending, under its field, until it is corrected', async () => {
    const s = await setup();
    const said = () => [s.field('name').errorText || '', s.field('max').errorText || '', s.inDoc('combo-course-form-error')?.textContent ?? null];
    const changed = (name: string) => s.field(name).dispatchEvent(new Event('input', { bubbles: true }));
    await click(s.field('save'));
    expect(said()).toEqual(['The course needs a name.', '', null]);
    changed('name');
    await ionValue(s.field('name'), 'Mains', 'ionInput');
    expect(said()).toEqual(['', '', null]);
    await ionValue(s.field('min'), '3', 'ionInput');
    await ionValue(s.field('max'), '2', 'ionInput');
    await click(s.field('save'));
    expect(said()).toEqual(['', 'The maximum (2) is below the minimum (3): nobody could ever satisfy this course.', null]);
    changed('max');
    await ionValue(s.field('max'), '4', 'ionInput');
    expect(said()).toEqual(['', '', null]);
    expect(s.sent()).toEqual([]);
  });

  it('a missing name after a refused one says only that it is missing (the two were read at once)', async () => {
    const s = await setup();
    const taken = 'That menu already has a course “Mains”.';
    s.answer(409, { error: { code: 'combo.group_exists', message: taken, fields: { name: taken } } });
    await ionValue(s.field('name'), 'Mains', 'ionInput');
    await click(s.field('save'));
    expect(s.field('name').errorText).toBe(taken);
    await ionValue(s.field('name'), '', 'ionInput');
    await click(s.field('save'));
    expect(s.field('name').errorText).toBe('The course needs a name.');
    // Typed and emptied again, the next try says it again.
    s.field('name').dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(s.field('name').errorText || '').toBe('');
    await click(s.field('save'));
    expect(s.field('name').errorText).toBe('The course needs a name.');
  });

  it('a name the menu already has comes back under Name', async () => {
    const s = await setup();
    const message = 'That menu already has a course “Mains”.';
    s.answer(409, { error: { code: 'combo.group_exists', message, fields: { name: message } } });
    await ionValue(s.field('name'), 'Mains', 'ionInput');
    await click(s.field('save'));
    expect(s.field('name').errorText).toBe(message);
    expect(s.field('name').value).toBe('Mains');
  });

  it('a refusal that names no field is said in the form until something is typed', async () => {
    const s = await setup();
    const busy = 'The business is busy. Try again.';
    s.answer(409, { error: { code: 'base.hub_busy', message: busy } });
    await ionValue(s.field('name'), 'Mains', 'ionInput');
    await click(s.field('save'));
    const said = () => [s.inDoc('combo-course-form-error')?.textContent?.trim() ?? null, s.field('name').errorText || ''];
    expect(said()).toEqual([busy, '']);
    s.field('name').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('name'), 'Desserts', 'ionInput');
    expect(said()).toEqual([null, '']);
  });

  it('the server’s reason under a field goes as soon as that field changes, and the other keeps its own (COMBO-F05)', async () => {
    const s = await setup();
    const words = 'Enter a whole number.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { min_choices: words, max_choices: words } } });
    await ionValue(s.field('name'), 'Mains', 'ionInput');
    await click(s.field('save'));
    expect([s.field('min').errorText, s.field('max').errorText]).toEqual([words, words]);

    s.field('max').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('max'), '3', 'ionInput');
    expect([s.field('min').errorText, s.field('max').errorText || '']).toEqual([words, '']);

    s.field('min').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('min'), '1', 'ionInput');
    expect([s.field('min').errorText || '', s.inDoc('combo-course-form-error')?.textContent ?? null]).toEqual(['', null]);
  });

  it('edits a course, sending only what changed, and is done', async () => {
    const s = await setup(COURSE);
    expect(s.field('title').textContent?.trim()).toBe('Course · Mains');
    expect([s.field('name').value, s.field('min').value, s.field('max').value]).toEqual(['Mains', '1', '2']);
    s.answer(200, COURSE);
    await ionValue(s.field('min'), '2', 'ionInput');
    await click(s.field('save'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/combo/groups/update', query: {}, body: { id: 'g1', min_choices: 2 } }]);
    expect(s.wrapper.emitted('done')).toHaveLength(1);
    await click(s.field('cancel'));
    expect(s.wrapper.emitted('done')).toHaveLength(2);
  });

  it('comes to the name of the course «Edit details» picks, though the form is at the foot of the page (COMBO-F05)', async () => {
    const setFocus = vi.spyOn(customElements.get('ion-input')!.prototype as HTMLIonInputElement, 'setFocus').mockResolvedValue();
    try {
      const s = await setup();
      expect(setFocus).not.toHaveBeenCalled();
      await s.wrapper.setProps({ course: COURSE });
      await settle();
      expect(setFocus).toHaveBeenCalledTimes(1);
      expect(setFocus.mock.contexts.at(-1)).toBe(s.field('name'));
      await s.wrapper.setProps({ course: null });
      await settle();
      expect(setFocus).toHaveBeenCalledTimes(1);
    } finally {
      setFocus.mockRestore();
    }
  });

  it('speaks Spanish', async () => {
    const s = await setup(null, 'es');
    expect(s.field('title').textContent?.trim()).toBe('Añadir un plato');
    expect(s.field('repeat').textContent).toContain('Se puede elegir la misma opción más de una vez');
  });
});
