import { FormModal } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';
import { click, flush, ionChecked, ionValue, mountInvoice } from '../__tests__/mount-invoice';
import { RENOVATIONS, templateList, WEDDINGS } from '../__tests__/template';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import TemplateFormModal from './TemplateFormModal.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);
vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<typeof import('@erplora/ui/shell')>()), toastSuccess: vi.fn() }));

const CREATE = '/api/invoice/templates';
const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];

async function setup(options: { shown?: boolean; locale?: 'en' | 'es' } = {}) {
  const open = ref(true);
  const templates = {
    list: ref(options.shown ? templateList().templates : []),
    current: ref(options.shown ? RENOVATIONS : null),
    look: ref({ color: options.shown ? RENOVATIONS.color : '', logo: '' }),
    businessLogo: () => WEDDINGS.logo_url,
    adopt: vi.fn(),
  } as unknown as SheetTemplates;
  const Host = defineComponent(
    () => () => h(TemplateFormModal, { open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), templates, texts: () => ({ notes: 'Thanks', blocks: [] }) }),
  );
  const m = await mountInvoice(Host, { locale: options.locale });
  const field = (name: string) => m.inDoc(`invoice-template-${name}`);
  const submit = async () => {
    await click(m.inDoc('invoice-template-form-submit'));
    await flush();
  };
  return { ...m, open, field, submit };
}

describe('TemplateFormModal', () => {
  it('is «Guardar como modelo» with its name, its logo, its colour and whether it is for new documents', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.inDoc('invoice-template-form')?.getAttribute('aria-label')).toBe('Guardar como modelo');
    expect(prop(s.field('name'), 'label')).toBe('Nombre');
    expect(s.inDoc('template-logo-label')?.textContent).toContain('Logo');
    expect(s.inDoc('template-logo-business')?.textContent).toContain('El del negocio');
    expect(prop(s.field('color'), 'label')).toBe('Color');
    expect(s.field('default')?.textContent).toContain('Usar en los documentos nuevos');
    expect(prop(s.field('default'), 'checked')).toBe(true);
    expect([s.field('target'), s.field('remove')]).toEqual([null, null]);
  });

  it('saves what is written and closes', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: [201, WEDDINGS] });
    await ionValue(s.field('name'), 'Weddings', 'ionInput');
    await ionValue(s.field('color'), '#225588', 'ionInput');
    await ionChecked(s.field('default'), false);
    await s.submit();
    expect(s.sent().map((sent) => sent.body)).toEqual([{ name: 'Weddings', color: '#225588', is_default: false, blocks: [], notes: 'Thanks' }]);
    expect(toastSuccess).toHaveBeenLastCalledWith('Template Weddings saved');
    expect(s.open.value).toBe(false);
  });

  it('says a refused name under it', async () => {
    const s = await setup();
    const taken = 'There is already a template with that name.';
    s.answerBy({ [CREATE]: [409, { error: { code: 'invoice.template_exists', message: taken, fields: { name: taken } } }] });
    await ionValue(s.field('name'), 'Weddings', 'ionInput');
    await s.submit();
    expect(prop(s.field('name'), 'errorText')).toBe(taken);
    expect(s.field('name')?.classList.contains('ion-invalid')).toBe(true);
    expect(s.open.value).toBe(true);
  });

  it('a colour the server refuses is said under it', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { color: 'That colour is not valid.' } } }] });
    await s.submit();
    expect(s.field('color-refused')?.textContent?.trim()).toBe('That colour is not valid.');
    await ionValue(s.field('color'), '#225588', 'ionInput');
    expect(s.field('color-refused')).toBeNull();
  });

  it('a name already corrected stays without its reason when Save is pressed with a colour that is none', async () => {
    const s = await setup({ locale: 'es' });
    const required = 'Este campo es obligatorio.';
    s.answerBy({ [CREATE]: [422, { error: { code: 'invalid_payload', message: 'Revisa los datos marcados.', fields: { name: required } } }] });
    await s.submit();
    expect(prop(s.field('name'), 'errorText')).toBe(required);
    const native = document.createElement('input');
    s.field('name')?.appendChild(native);
    native.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('name'), 'ZZA3-Prueba', 'ionInput');
    expect(prop(s.field('name'), 'errorText') || '').toBe('');

    const color = document.createElement('input');
    s.field('color')?.appendChild(color);
    color.value = '#12';
    color.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    await s.submit();

    expect(s.sent()).toHaveLength(1);
    expect([prop(s.field('name'), 'errorText') || '', s.field('name')?.classList.contains('ion-invalid')]).toEqual(['', false]);
    expect(s.inDoc('invoice-template-form-error')).toBeNull();
  });

  it('a text that is no colour is not saved as the colour before it', async () => {
    const s = await setup();
    const input = document.createElement('input');
    s.field('color')?.appendChild(input);
    input.value = '#zz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    await s.submit();
    expect([s.sent(), s.open.value]).toEqual([[], true]);
    input.value = 'AA3300';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('color'), 'AA3300', 'ionInput');
    s.answerBy({ [CREATE]: [201, WEDDINGS] });
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ color: '#aa3300' });
  });

  it('the template the sheet uses may be changed or removed, its icon alone', async () => {
    const s = await setup({ shown: true });
    expect(prop(s.field('target'), 'label')).toBe('Save to');
    expect([prop(s.field('target'), 'value'), prop(s.field('name'), 'value'), s.field('remove')]).toEqual(['new', '', null]);
    await ionValue(s.field('target'), 't1');
    expect(prop(s.field('name'), 'value')).toBe('Renovations');
    const remove = s.field('remove') as HTMLElement;
    expect([accessibleName(remove), remove.textContent?.trim(), remove.getAttribute('title')]).toEqual(['Remove the template', '', 'Remove the template']);
    mocks.confirm.mockResolvedValueOnce(true);
    s.answerBy({ '/api/invoice/templates/delete': [200, { id: 't1', name: 'Renovations' }] });
    await click(remove);
    await flush();
    expect(toastSuccess).toHaveBeenLastCalledWith('Template Renovations removed');
    expect(s.open.value).toBe(false);
  });

  it('asks before losing what was written', async () => {
    const s = await setup();
    const canDismiss = s.wrapper.findComponent(FormModal).props('canDismiss') as () => Promise<boolean>;
    expect(await canDismiss()).toBe(true);
    await ionValue(s.field('name'), 'Weddings', 'ionInput');
    mocks.confirm.mockResolvedValueOnce(false);
    expect(await canDismiss()).toBe(false);
  });

  it('which template it is saved to is nothing to lose, what is changed of it is', async () => {
    mocks.confirm.mockClear();
    const s = await setup({ shown: true });
    const canDismiss = s.wrapper.findComponent(FormModal).props('canDismiss') as () => Promise<boolean>;
    await ionValue(s.field('target'), 't1');
    expect([await canDismiss(), mocks.confirm.mock.calls.length]).toEqual([true, 0]);
    await ionValue(s.field('name'), 'Works', 'ionInput');
    mocks.confirm.mockResolvedValueOnce(false);
    expect(await canDismiss()).toBe(false);
  });
});
