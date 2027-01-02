// What the tests of the template editor share: a template as Meta approved it and `setup()`, which opens the editor.
import TemplateFormModal from '../components/TemplateFormModal.vue';
import type { TemplateOut } from '../../../../frontend/generated/operation-types/whatsapp_inbox';
import { ionValue, mountInbox, settle } from './mount-inbox';

export const ID = 'whatsapp-inbox-template-editor';

export const approved = (over: Partial<TemplateOut> = {}): TemplateOut => ({
  id: 't1',
  name: 'recordatorio',
  language: 'es',
  category: 'UTILITY',
  status: 'APPROVED',
  header_format: 'TEXT',
  header: 'Tu cita',
  header_sample: null,
  body: 'Hola {{1}}, te esperamos el {{2}}.',
  body_examples: ['Ana', 'viernes'],
  footer: 'Peluquería Ana',
  buttons: [{ type: 'QUICK_REPLY', text: 'Confirmar', url: '', phone_number: '' }],
  variables: 2,
  rejected_reason: '',
  meta_id: 'm1',
  synced_at: null,
  draft: null,
  submit_state: '',
  submit_error_code: '',
  submit_error: '',
  editable: true,
  sendable: true,
  supported: true,
  deleting: false,
  ...over,
});

type Control = HTMLElement & { value?: unknown; disabled?: boolean; label?: string; fill?: string; errorText?: string };

export async function setup(template: TemplateOut | null = null, locale: 'en' | 'es' = 'en') {
  const m = await mountInbox(TemplateFormModal, { props: { open: true, template }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const field = (name: string) => m.inDoc(`${ID}-${name}`) as Control;
  const submit = () => field('submit');
  async function type(name: string, value: string) {
    await ionValue(field(name), value, 'ionInput');
  }
  async function choose(name: string, value: string) {
    await ionValue(field(name), value, 'ionChange');
  }
  return { ...m, field, submit, type, choose };
}
