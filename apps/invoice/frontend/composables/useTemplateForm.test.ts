import { toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { flush, mountComposable } from '../__tests__/mount-invoice';
import { RENOVATIONS, templateList, WEDDINGS } from '../__tests__/template';
import type { TemplateOut } from '../../../../frontend/generated/operation-types/invoice';
import type { SheetTemplates } from './useSheetTemplates';
import { NEW_TEMPLATE, useTemplateForm } from './useTemplateForm';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);
vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<typeof import('@erplora/ui/shell')>()), toastSuccess: vi.fn() }));
beforeEach(() => mocks.confirm.mockReset());

const CREATE = '/api/invoice/templates';
const UPDATE = '/api/invoice/templates/update';
const LOGO = '/api/invoice/templates/logo';
const LOGO_REMOVE = '/api/invoice/templates/logo/remove';
const DELETE = '/api/invoice/templates/delete';
const TEXTS = { template_id: 't1', notes: 'Thanks', blocks: RENOVATIONS.blocks };
const PICTURE = { url: 'data:image/png;base64,AQID', upload: { filename: 'logo.png', content_type: 'image/png' as const, data_base64: 'AQID' } };
const BAD_PICTURE = { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { data_base64: 'This file is not a PNG image.' } } };

async function setup(list: TemplateOut[] = [], shown?: TemplateOut) {
  const open = ref(false);
  const adopt = vi.fn();
  const rows = templateList(...list).templates;
  const templates = {
    list: ref(list.length ? rows : []),
    current: ref(shown ?? null),
    look: ref({ color: shown?.color ?? '', logo: '' }),
    adopt,
  } as unknown as SheetTemplates;
  let form!: ReturnType<typeof useTemplateForm>;
  const m = await mountComposable(() => {
    form = useTemplateForm(open, templates, () => TEXTS);
  });
  open.value = true;
  await nextTick();
  const posted = () => m.sent().map((sent) => [sent.path, sent.body]);
  async function save(): Promise<void> {
    await form.save();
    await flush();
  }
  return { ...m, open, form: () => form, posted, save, adopt };
}

describe('useTemplateForm: a new template', () => {
  it('the first one starts in the usual colour, with the business’s logo and for new documents', async () => {
    const s = await setup();
    expect(s.form().form.value).toEqual({ target: NEW_TEMPLATE, name: '', color: '#0091ce', isDefault: true, logo: { url: '', upload: null } });
    expect(s.form().targets.value).toEqual([]);
    expect(s.form().editing.value).toBeNull();
  });

  it('another one starts in the sheet’s colour and is not for new documents; the sheet’s own may be changed instead', async () => {
    const s = await setup([RENOVATIONS, WEDDINGS], WEDDINGS);
    expect(s.form().form.value).toMatchObject({ target: NEW_TEMPLATE, name: '', color: '#225588', isDefault: false });
    expect(s.form().targets.value).toEqual([
      { id: NEW_TEMPLATE, label: 'A new template' },
      { id: 't2', label: 'Weddings' },
    ]);
  });

  it('keeps the sheet’s texts, never its customer nor its items, says so, closes and the sheet takes it', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: [201, RENOVATIONS] });
    s.form().set('name', ' Renovations ');
    s.form().set('color', '#aa3300');
    await s.save();
    expect(s.posted()).toEqual([[CREATE, { name: 'Renovations', color: '#aa3300', is_default: true, blocks: RENOVATIONS.blocks, notes: 'Thanks' }]]);
    expect(toastSuccess).toHaveBeenLastCalledWith('Template Renovations saved');
    expect(s.open.value).toBe(false);
    expect(s.adopt).toHaveBeenCalledWith(RENOVATIONS);
  });

  it('uploads the logo chosen once the template exists, and the sheet takes it with its logo', async () => {
    const s = await setup();
    const withLogo = { ...WEDDINGS, logo_url: '/own.png', own_logo: true };
    s.answerBy({ [CREATE]: [201, WEDDINGS], [LOGO]: [200, withLogo] });
    s.form().set('name', 'Weddings');
    s.form().set('logo', PICTURE);
    await s.save();
    expect(s.posted()[1]).toEqual([LOGO, { template_id: 't2', ...PICTURE.upload }]);
    expect(s.adopt).toHaveBeenCalledWith(withLogo);
  });

  it('a logo the server refuses says so under it; the template is saved already, and another try changes it', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: [201, WEDDINGS], [LOGO]: [422, BAD_PICTURE] });
    s.form().set('name', 'Weddings');
    s.form().set('logo', PICTURE);
    await s.save();
    expect(s.form().error.value).toMatchObject({ message: 'This file is not a PNG image.', fields: { logo: 'This file is not a PNG image.' } });
    expect([s.open.value, s.adopt.mock.calls.length]).toEqual([true, 0]);
    expect(s.form().targets.value).toEqual([]);
    s.form().set('logo', { url: '', upload: null });
    expect(s.form().error.value).toBeNull();
    s.answerBy({ [UPDATE]: [200, WEDDINGS] });
    await s.save();
    expect(s.posted().slice(2)).toEqual([[UPDATE, { template_id: 't2', name: 'Weddings', color: '#0091ce', is_default: true, blocks: RENOVATIONS.blocks, notes: 'Thanks' }]]);
    expect(s.open.value).toBe(false);
  });

  it('a logo that could not be sent for want of a server is said under it too', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: [201, WEDDINGS], [LOGO]: [500, { error: { code: 'internal_error', message: 'Boom' } }] });
    s.form().set('name', 'Weddings');
    s.form().set('logo', PICTURE);
    await s.save();
    expect(s.form().error.value?.fields).toEqual({ logo: 'The logo could not be saved' });
  });

  it('a refused name stays in the window, under its field, with what was written', async () => {
    const s = await setup();
    const taken = 'There is already a template with that name.';
    s.answerBy({ [CREATE]: [409, { error: { code: 'invoice.template_exists', message: taken, fields: { name: taken } } }] });
    s.form().set('name', 'Weddings');
    await s.save();
    expect(s.form().error.value?.fields).toEqual({ name: taken });
    expect([s.open.value, s.form().form.value.name, s.form().pending.value]).toEqual([true, 'Weddings', false]);
  });

  it('a colour that is not one sends nothing', async () => {
    const s = await setup();
    s.form().set('name', 'Weddings');
    s.form().set('color', '#zz');
    await s.save();
    expect([s.posted(), s.open.value]).toEqual([[], true]);
  });

  it('says it once while it saves', async () => {
    const s = await setup();
    let reply!: (response: Response) => void;
    s.answerBy({ [CREATE]: () => new Promise((done) => (reply = done)) });
    s.form().set('name', 'Weddings');
    const first = s.form().save();
    const second = s.form().save();
    expect(s.form().pending.value).toBe(true);
    reply(Response.json(WEDDINGS, { status: 201 }));
    await Promise.all([first, second]);
    expect(s.posted()).toHaveLength(1);
  });

  it('opens blank again, whatever it said before', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: [500, { error: { code: 'internal_error', message: 'Boom' } }] });
    s.form().set('name', 'Weddings');
    await s.save();
    expect(s.form().error.value?.message).toBe('The template could not be saved');
    s.open.value = false;
    await nextTick();
    s.open.value = true;
    await nextTick();
    expect([s.form().form.value.name, s.form().error.value]).toEqual(['', null]);
  });
});

describe('useTemplateForm: the template the sheet uses', () => {
  async function changing(template: TemplateOut) {
    const s = await setup([RENOVATIONS, WEDDINGS], template);
    s.form().choose(template.id);
    return s;
  }

  it('shows what it is, and saving changes it', async () => {
    const s = await changing(RENOVATIONS);
    expect(s.form().editing.value?.id).toBe('t1');
    expect(s.form().form.value).toEqual({ target: 't1', name: 'Renovations', color: '#aa3300', isDefault: true, logo: { url: RENOVATIONS.logo_url, upload: null } });
    s.answerBy({ [UPDATE]: [200, RENOVATIONS] });
    s.form().set('isDefault', false);
    await s.save();
    expect(s.posted()).toEqual([[UPDATE, { template_id: 't1', name: 'Renovations', color: '#aa3300', is_default: false, blocks: RENOVATIONS.blocks, notes: 'Thanks' }]]);
  });

  it('removing its logo gives it back the business’s; without one of its own there is nothing to remove', async () => {
    const s = await changing(RENOVATIONS);
    s.answerBy({ [UPDATE]: [200, RENOVATIONS], [LOGO_REMOVE]: [200, WEDDINGS] });
    s.form().set('logo', { url: '', upload: null });
    await s.save();
    expect(s.posted()[1]).toEqual([LOGO_REMOVE, { template_id: 't1' }]);
    const plain = await changing(WEDDINGS);
    expect(plain.form().form.value.logo).toEqual({ url: '', upload: null });
    plain.answerBy({ [UPDATE]: [200, WEDDINGS] });
    await plain.save();
    expect(plain.posted()).toHaveLength(1);
  });

  it('going back to a new one starts it blank', async () => {
    const s = await changing(RENOVATIONS);
    s.form().choose(NEW_TEMPLATE);
    expect(s.form().form.value).toMatchObject({ target: NEW_TEMPLATE, name: '', isDefault: false, logo: { url: '', upload: null } });
  });

  it('one that no longer exists is said under «Save to»', async () => {
    const s = await changing(RENOVATIONS);
    s.answerBy({ [UPDATE]: [404, { error: { code: 'invoice.template_not_found', message: 'This template does not exist.' } }] });
    await s.save();
    expect(s.form().error.value?.fields).toEqual({ target: 'This template does not exist.' });
  });

  it('removing it asks first, says what happens to its documents and closes', async () => {
    const s = await changing(RENOVATIONS);
    mocks.confirm.mockResolvedValueOnce(false);
    await s.form().remove();
    expect(s.posted()).toEqual([]);
    expect(mocks.confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: 'Remove the template Renovations?',
        message: 'The documents that use it are left without a template, and new ones start blank.',
        confirmLabel: 'Remove the template',
        tone: 'danger',
      }),
    );
    mocks.confirm.mockResolvedValueOnce(true);
    s.answerBy({ [DELETE]: [200, { id: 't1', name: 'Renovations' }] });
    await s.form().remove();
    expect(s.posted()).toEqual([[DELETE, { template_id: 't1' }]]);
    expect(toastSuccess).toHaveBeenLastCalledWith('Template Renovations removed');
    expect([s.open.value, s.adopt.mock.calls.length]).toEqual([false, 0]);
  });

  it('removing one that is not for new documents leaves its documents with that one', async () => {
    const s = await changing(WEDDINGS);
    mocks.confirm.mockResolvedValueOnce(false);
    await s.form().remove();
    expect(mocks.confirm.mock.calls[0][0].message).toBe('The documents that use it take the one for new documents.');
  });

  it('one that could not be removed stays, and the window says why', async () => {
    const s = await changing(WEDDINGS);
    mocks.confirm.mockResolvedValueOnce(true);
    s.answerBy({ [DELETE]: [403, { error: { code: 'forbidden', message: 'You may not do this.' } }] });
    await s.form().remove();
    expect([s.open.value, s.form().error.value?.message]).toEqual([true, 'You may not do this.']);
  });
});
