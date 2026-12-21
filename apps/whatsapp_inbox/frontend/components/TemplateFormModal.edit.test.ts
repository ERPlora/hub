// WHATSAPP_INBOX-F30 (edit a template): a row opens «Edit template — {name}» with what Meta has (or the changes still
// on their way), its verdict and its reason; name and language never change, and the category only while Meta has
// not approved it.
import { describe, expect, it } from 'vitest';

import { click, flush } from '../__tests__/mount-inbox';
import { approved, ID, setup } from '../__tests__/template-form';

describe('TemplateFormModal: editing a template (WHATSAPP_INBOX-F30)', () => {
  it('is «Edit template — {name}» with what Meta has; name and language do not change', async () => {
    const s = await setup(approved());
    expect(s.inDoc(ID)?.getAttribute('aria-label')).toBe('Edit template — recordatorio');
    expect(s.field('name')).toBeNull();
    expect(s.field('language')).toBeNull();
    expect(s.field('identity').textContent).toContain('recordatorio');
    expect(s.field('body').value).toBe('Hola {{1}}, te esperamos el {{2}}.');
    expect(s.field('example-2').value).toBe('viernes');
    expect(s.field('button-0-text').value).toBe('Confirmar');
    // Meta approved it: its category stays.
    expect(s.field('category').disabled).toBe(true);
    expect(s.field('state').textContent).toContain('Approved');
    expect(s.field('state').textContent).toContain('the approved one keeps being sent');
  });

  it('with changes still on their way it shows them, and why they did not get there', async () => {
    const s = await setup(
      approved({
        draft: {
          category: 'UTILITY',
          header_format: '',
          header: '',
          header_sample: null,
          body: 'Hola {{1}}, nueva hora el {{2}}.',
          body_examples: ['Ana', 'lunes'],
          footer: '',
          buttons: [],
        },
        submit_state: 'failed',
        submit_error_code: 'whatsapp_inbox.template_refused',
        submit_error: 'Template body has too many variables',
      }),
    );
    expect(s.field('body').value).toBe('Hola {{1}}, nueva hora el {{2}}.');
    expect(s.field('state').textContent).toContain('Template body has too many variables');
  });

  it('a rejected one says Meta’s reason and its category can change', async () => {
    const s = await setup(approved({ status: 'REJECTED', rejected_reason: 'INVALID_FORMAT' }));
    expect(s.field('state').textContent).toContain("Meta's reason: its format is not valid");
    expect(s.field('category').disabled).toBe(false);
  });

  it('«Save and send to Meta» sends the changes without the name or the language', async () => {
    const s = await setup(approved());
    await s.type('footer', 'Peluquería Ana · Centro');
    s.answer(200, approved({ submit_state: 'queued' }));
    expect(s.submit().textContent).toContain('Save and send to Meta');
    await click(s.submit());
    await flush();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/whatsapp_inbox/templates/update',
        query: {},
        body: {
          id: 't1',
          category: 'UTILITY',
          header: 'Tu cita',
          body: 'Hola {{1}}, te esperamos el {{2}}.',
          body_examples: ['Ana', 'viernes'],
          footer: 'Peluquería Ana · Centro',
          buttons: [{ type: 'QUICK_REPLY', text: 'Confirmar' }],
          submit_key: expect.any(String),
        },
      },
    ]);
  });

  it('speaks Spanish', async () => {
    const s = await setup(null, 'es');
    expect(s.inDoc(ID)?.getAttribute('aria-label')).toBe('Nueva plantilla');
    expect(s.field('name').label).toBe('Nombre');
    expect(s.submit().textContent).toContain('Enviar a revisión de Meta');
  });
});
