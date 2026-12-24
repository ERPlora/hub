// WHATSAPP_INBOX-F29 (create a template and send it for review): Settings → «Add template» opens «New template» —
// Name (lowercase, numbers and underscores), Language, Category (Utility or Marketing), Header, Text with an
// «Example» box per variable it uses, Footer and up to 10 buttons (quick replies, links, a call) —; «Send to Meta
// for review» waits for what Meta needs and sends it. A refusal stays in the dialog.
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { itLiftsAReasonAboutBoth, itTellsTheCorrectedFieldApart, type OpenRefused, refusedWithTheSameWords, SAME_WORDS } from '../../../../base/frontend/__tests__/same-words-refusal';
import { click, flush, ionValue, settle } from '../__tests__/mount-inbox';
import { approved, ID, setup } from '../__tests__/template-form';

describe('TemplateFormModal: a new template (WHATSAPP_INBOX-F29)', () => {
  it('is «New template» with outlined boxes and «Send to Meta for review»', async () => {
    const s = await setup();
    expect(s.inDoc(ID)?.getAttribute('aria-label')).toBe('New template');
    for (const name of ['name', 'header', 'body', 'footer']) {
      expect([s.field(name).fill, s.field(name).getAttribute('mode')]).toEqual(['outline', 'md']);
    }
    expect(s.field('name').label).toBe('Name');
    expect(s.field('language').value).toBe('es');
    expect(s.field('category').value).toBe('UTILITY');
    expect(s.submit().textContent).toContain('Send to Meta for review');
  });

  it('asks for an example of each variable the text uses; sending waits for all of them', async () => {
    const s = await setup();
    await s.type('name', 'recordatorio_cita');
    await s.type('body', 'Hola {{1}}, te esperamos el {{2}}.');
    expect(s.field('example-1').label).toBe('Example for variable 1');
    expect(s.field('example-2')).toBeTruthy();
    expect(await markedOnPress(s.submit())).toEqual(['body_examples']);
    await s.type('example-1', 'Ana');
    expect(await markedOnPress(s.submit())).toEqual(['body_examples']);
    expect([s.field('example-1'), s.field('example-2')].map((field) => field.classList.contains('ion-invalid'))).toEqual([false, true]);
    await s.type('example-2', 'viernes');
    expect(s.submit().disabled).toBe(false);
    await s.type('body', 'Hola {{1}}.');
    expect(s.field('example-2')).toBeNull();
    expect(s.submit().disabled).toBe(false);
  });

  it('a name Meta would refuse says so under it before anything is sent', async () => {
    const s = await setup();
    await s.type('name', 'Recordatorio Cita');
    await s.type('body', 'Hola');
    expect(await markedOnPress(s.submit())).toEqual(['name']);
    expect(s.inDoc(ID)?.textContent).toContain('Use lowercase letters, numbers and underscores only.');
  });

  it('buttons: quick replies, a link that needs its https:// address, a call that needs its number; at most 10', async () => {
    const s = await setup();
    await s.type('name', 'promo_otono');
    await s.choose('category', 'MARKETING');
    await s.type('body', '¡Oferta de otoño!');
    await click(s.field('button-add'));
    await s.type('button-0-text', 'Me interesa');
    await click(s.field('button-add'));
    await s.choose('button-1-type', 'URL');
    await s.type('button-1-text', 'Ver la oferta');
    expect(await markedOnPress(s.submit())).toEqual([]); // the link has no address yet
    expect(s.inDoc(ID)?.textContent).toContain('Complete each button: its text and its address');
    await s.type('button-1-url', 'https://peluqueria.test/otono');
    await click(s.field('button-add'));
    await s.choose('button-2-type', 'PHONE_NUMBER');
    await s.type('button-2-text', 'Llamar');
    await s.type('button-2-phone_number', '+34910000000');
    expect(s.submit().disabled).toBe(false);
    s.answer(201, approved({ id: 't9', name: 'promo_otono', status: 'DRAFT', submit_state: 'queued' }));
    await click(s.submit());
    await flush();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/whatsapp_inbox/templates',
        query: {},
        body: {
          name: 'promo_otono',
          language: 'es',
          category: 'MARKETING',
          header: '',
          body: '¡Oferta de otoño!',
          body_examples: [],
          footer: '',
          buttons: [
            { type: 'QUICK_REPLY', text: 'Me interesa' },
            { type: 'URL', text: 'Ver la oferta', url: 'https://peluqueria.test/otono' },
            { type: 'PHONE_NUMBER', text: 'Llamar', phone_number: '+34910000000' },
          ],
          submit_key: expect.any(String),
        },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a button is removed with its ✕, and there is no 11th', async () => {
    const s = await setup();
    for (let n = 0; n < 10; n += 1) await click(s.field('button-add'));
    expect(s.field('button-add').disabled).toBe(true);
    await click(s.field('button-9-remove'));
    expect(s.field('button-9-text')).toBeNull();
    expect(s.field('button-add').disabled).toBe(false);
  });

  // The buttons are refused as a whole (too many links, quick replies apart) on a line of their own above them: any
  // change to the buttons takes that line away at once, and only it (hub#1448).
  describe('a refusal of the buttons as a whole goes with any change to them, before sending again', () => {
    const KINDS = 'At most 2 link buttons and 1 call button.';
    const NAME = 'There is already a template with this name in that language.';

    async function refusedButtons(fields: Record<string, string> = { buttons: KINDS }) {
      const s = await setup();
      await s.type('name', 'promo_otono');
      await s.type('body', '¡Oferta de otoño!');
      for (const n of [0, 1, 2]) {
        await click(s.field('button-add'));
        await s.choose(`button-${n}-type`, 'URL');
        await s.type(`button-${n}-text`, `Ver ${n}`);
        await s.type(`button-${n}-url`, `https://peluqueria.test/${n}`);
      }
      s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields } });
      await click(s.submit());
      await flush();
      const said = () => s.field('button-add').closest('section')?.textContent ?? '';
      return { ...s, said };
    }

    it.each([
      ['another type', (s: Awaited<ReturnType<typeof refusedButtons>>) => s.choose('button-2-type', 'QUICK_REPLY')],
      ['removing one', (s: Awaited<ReturnType<typeof refusedButtons>>) => click(s.field('button-2-remove'))],
      ['typing a button’s text', (s: Awaited<ReturnType<typeof refusedButtons>>) => s.type('button-0-text', 'Ver más')],
    ])('%s', async (_, change) => {
      const s = await refusedButtons();
      expect(s.said()).toContain(KINDS);
      await change(s);
      expect(s.said()).not.toContain(KINDS);
      expect(s.sent()).toHaveLength(1);
    });

    it('another field’s refusal stays under it', async () => {
      const s = await refusedButtons({ name: NAME, buttons: KINDS });
      await click(s.field('button-2-remove'));
      expect([s.field('name').errorText, s.said().includes(KINDS)]).toEqual([NAME, false]);
    });
  });

  it('a name another template has is said under it, until it is corrected; what was typed stays', async () => {
    const s = await setup();
    await s.type('name', 'recordatorio');
    await s.type('body', 'Hola');
    const message = 'There is already a template “recordatorio” in that language.';
    s.answer(409, { error: { code: 'whatsapp_inbox.template_exists', message, fields: { name: message } } });
    await click(s.submit());
    await flush();
    expect([s.field('name').errorText, s.inDoc(`${ID}-error`)?.textContent ?? null]).toEqual([message, null]);
    expect(s.field('name').value).toBe('recordatorio');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    s.field('name').dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('name', 'recordatorio_2');
    expect([s.field('name').errorText || '', s.inDoc(`${ID}-error`)?.textContent ?? null]).toEqual(['', null]);
  });
});

describe('TemplateFormModal: a refusal under a field (WHATSAPP_INBOX-F29, F30)', () => {
  it('goes away as soon as that field is changed; the others stay until theirs is', async () => {
    const s = await setup();
    await s.type('name', 'recordatorio');
    await s.type('body', 'Hola {{nombre}}');
    const fields = { body: 'Number the variables 1, 2, 3… in order, without skipping any.', footer: 'The header and the footer cannot have variables.' };
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields } });
    await click(s.submit());
    await flush();
    expect(s.field('body').errorText).toBe(fields.body);
    expect(s.field('footer').errorText).toBe(fields.footer);
    await s.type('body', 'Hola {{1}}');
    await flush();
    expect(s.field('body').errorText ?? '').toBe('');
    expect(s.field('footer').errorText).toBe(fields.footer);
  });
});

describe('TemplateFormModal: fields refused with the same words (hub#888)', () => {
  const KEYS = ['name', 'language', 'header', 'body', 'body_examples', 'footer'];
  /** The examples are one field, `body_examples`: the first example says its refusal. */
  const FIELD_OF: Record<string, string> = { body_examples: 'example-1' };
  /** «New template» with two variables and their examples, «Send to Meta for review» answered with `refusal`. */
  async function refused(locale: 'en' | 'es', refusal: ReturnType<typeof refusedWithTheSameWords>) {
    const s = await setup(null, locale);
    await s.type('name', 'recordatorio');
    await s.type('header', 'Tu cita');
    await s.type('body', 'Hola {{1}}, te esperamos el {{2}}.');
    await s.type('example-1', 'Ana');
    await s.type('example-2', 'viernes');
    await s.type('footer', 'Peluquería Ana');
    s.answer(422, refusal);
    const send = async () => {
      await click(s.submit());
      await flush();
    };
    return { ...s, fieldOf: (key: string) => s.field(FIELD_OF[key] ?? key), send };
  }

  const open: OpenRefused = async (locale, refusal) => {
    const s = await refused(locale, refusal);
    return { field: s.fieldOf, send: s.send, settle };
  };
  itTellsTheCorrectedFieldApart(KEYS, open, 'body_examples');

  // Meta takes a name once per language: the same name may be free in another one.
  itLiftsAReasonAboutBoth([['name', 'language']], open);

  // Meta refuses the examples as a whole (one missing, one too many): the mark sits on the first, and correcting any
  // of them takes it away.
  it('the examples are one field: correcting the second takes the mark off the first, and only that one', async () => {
    const s = await refused('en', refusedWithTheSameWords(KEYS));
    await s.send();
    expect(KEYS.map((key) => s.fieldOf(key).errorText)).toEqual(KEYS.map(() => SAME_WORDS));
    const second = s.field('example-2');
    second.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(second, 'sábado', 'ionInput');
    expect(KEYS.filter((key) => s.fieldOf(key).errorText)).toEqual(['name', 'language', 'header', 'body', 'footer']);
  });

  // The window only starts the refusal over (`edited`) for a field the refusal names; a keystroke in a field it does
  // not name is told by FormModal alone, by that field's name, so a name that is another field's key takes that
  // field's mark. Real case: a text numbered {{1}}, {{3}} is refused under `body` alone (the examples are not read)
  // and the person types in an example: the text must stay marked.
  // The language is chosen, and judged together with the name: it is not one of these.
  const TYPED = KEYS.filter((key) => key !== 'language');
  it.each(TYPED)('%s, typed in while the refusal does not name it, takes no other field’s mark', async (key) => {
    const others = TYPED.filter((other) => other !== key);
    const s = await refused('en', refusedWithTheSameWords(others));
    await s.send();
    expect(others.map((other) => s.fieldOf(other).errorText)).toEqual(others.map(() => SAME_WORDS));
    const typed = s.fieldOf(key);
    typed.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(typed, `${String(typed.value ?? '')}x`, 'ionInput');
    expect(KEYS.filter((other) => s.fieldOf(other).errorText)).toEqual(others);
  });
});

describe('TemplateFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('new: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc(ID),
      change: () => s.type('name', 'aviso_cita'),
      restore: () => s.type('name', ''),
    });
  });

  it('editing: the template as loaded closes; a change asks; restored as loaded closes again', async () => {
    const template = approved();
    const s = await setup(template);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc(ID),
      change: () => s.type('footer', 'Salón Aurora'),
      restore: () => s.type('footer', template.footer),
    });
  });
});
