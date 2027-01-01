// The business's own fields in the service form (SERVICE-F01, F02): the shared block after the service's own fields, sent
// with it when it is created or edited; a refusal goes under its field.
import { describe, expect, it } from 'vitest';

import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { business, ionValue, mountOpen, page, settle } from '../__tests__/mount-service';
import { service } from '../__tests__/service';
import ServiceFormModal from './ServiceFormModal.vue';

type Control = HTMLElement & { value?: unknown; errorText?: string };
const field = (id: string, field_type: CustomFieldValueOut['field_type'], value = ''): CustomFieldValueOut => ({
  field_id: id, name: id, field_type, options: [], is_required: false, sort_order: 0, value,
});
const FIELDS = [field('formula', 'text', '7.1'), field('grams', 'number', '30')];
const EMPTY = FIELDS.map((f) => ({ ...f, value: '' }));
const UPDATE = '/api/service/services/update';

async function setup(props: Record<string, unknown>, answers: Record<string, [number, unknown]> = {}) {
  const m = await mountOpen(ServiceFormModal, { props });
  m.answerBy(answers);
  await m.live();
  await m.result('base.business.get', business());
  await m.result('service.settings.get', { default_tax_category_key: 'service.generic', default_tax_category_name: 'Generic' });
  await m.result('tax.category.list', page([{ key: 'service.generic' }]));
  await settle();
  const control = (id: string) => m.inDoc(`service-form-field-${id}`) as Control | null;
  async function type(target: Control | null, value: string) {
    target!.value = value;
    target!.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await settle();
  }
  async function submit() {
    (m.inDoc('service-form-submit') as Control).click();
    await settle();
    await settle();
  }
  const posted = (path: string) => m.sent().filter((call) => call.method === 'POST' && call.path === path).map((call) => call.body);
  return { ...m, control, type, submit, posted };
}

describe('ServiceFormModal: the custom fields of the business', () => {
  it('shows none, nor sends any, where there are none', async () => {
    const s = await setup({ service: service('s1') });
    expect(s.inDoc('service-form-custom-fields')).toBeNull();
    await s.submit();
    expect(s.posted(UPDATE)).toEqual([{ id: 's1' }]);
  });

  it('a new service is created with what was typed in them', async () => {
    const s = await setup({ service: null, customFields: EMPTY });
    await ionValue(s.inDoc('service-form-name') as HTMLElement, 'Colour', 'ionInput');
    await s.type(s.control('formula'), '7.1');
    await s.submit();
    expect(s.posted('/api/service/services')).toMatchObject([{ name: 'Colour', field_values: [{ field_id: 'formula', value: '7.1' }] }]);
  });

  it('an edit opens with its values and sends only the one changed', async () => {
    const s = await setup({ service: service('s1'), customFields: FIELDS });
    expect([s.control('formula')?.value, s.control('grams')?.value]).toEqual(['7.1', '30']);
    await s.type(s.control('grams'), '45.5');
    await s.submit();
    expect(s.posted(UPDATE)).toEqual([{ id: 's1', field_values: [{ field_id: 'grams', value: '45.5' }] }]);
  });

  it('a number that cannot be read is not sent, and a refusal is said under its field', async () => {
    const message = 'This field is required.';
    const s = await setup(
      { service: service('s1'), customFields: FIELDS },
      { [UPDATE]: [422, { error: { code: 'base.record_field_required', message, fields: { 'field_values.formula': message } } }] },
    );
    await s.type(s.control('grams'), 'some');
    await s.submit();
    expect([s.control('grams')?.errorText, s.posted(UPDATE)]).toEqual(['Enter a number.', []]);
    await s.type(s.control('grams'), '40');
    await s.submit();
    expect(s.control('formula')?.errorText).toBe(message);
  });

  it('something typed in them is asked about before leaving', async () => {
    const s = await setup({ service: service('s1'), customFields: FIELDS });
    await s.type(s.control('formula'), '8.0');
    (s.inDoc('service-form-cancel') as Control).click();
    await settle();
    expect(document.body.textContent).toContain('Discard changes?');
  });
});
