import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { errorFrame, flush, mountComposable, OWNER } from '../__tests__/mount-invoice';
import { NO_TEMPLATES, RENOVATIONS, TEMPLATE_READ, templateList, WEDDINGS } from '../__tests__/template';
import { useQuoteDraft } from './useQuoteDraft';
import { type SheetTemplatesOptions, useSheetTemplates } from './useSheetTemplates';

const LIST = 'invoice.template.list';
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.add_quote'] });
const EMPLOYEE = withMenu('invoice', { ...OWNER, permissions: ['invoice.add_quote'] });
const BUSINESS_LOGO = '/p/media/hub/logo/business.png';
const COUNTER = { ...RENOVATIONS, is_default: false };

async function setup(options: Partial<SheetTemplatesOptions> = {}, session = MAKER) {
  let templates!: ReturnType<typeof useSheetTemplates>;
  let draft!: ReturnType<typeof useQuoteDraft>;
  const m = await mountComposable(
    () => {
      draft = useQuoteDraft();
      draft.load(null);
      templates = useSheetTemplates(draft, { fresh: true, logo: () => BUSINESS_LOGO, ...options });
    },
    { session, answers: { [TEMPLATE_READ]: [200, RENOVATIONS] } },
  );
  const call = await m.live();
  const list = async (answer: unknown = templateList(), rev = 1) => {
    await m.result(LIST, answer, {}, rev);
    await flush();
  };
  const said = () => draft.blocks.value.map((block) => (block.kind === 'lines' ? 'lines' : block.title));
  return { ...m, call, list, said, draft: () => draft, templates: () => templates };
}

describe('useSheetTemplates: a new document', () => {
  it('opens with the texts, the logo and the colour of the template for new documents, with nothing written yet', async () => {
    const s = await setup();
    expect(s.templates().ready.value).toBe(false);
    await s.list();
    expect(s.templates().ready.value).toBe(true);
    expect(s.sent().map((sent) => [sent.path, sent.query])).toEqual([[TEMPLATE_READ, { template_id: 't1' }]]);
    expect(s.said()).toEqual(['Scope', 'lines']);
    expect([s.draft().notes.value, s.draft().noteShown.value]).toEqual(['Thank you', true]);
    expect(s.draft().templateId.value).toBe('t1');
    expect(s.draft().dirty.value).toBe(false);
    expect(s.templates().current.value?.name).toBe('Renovations');
    expect(s.templates().look.value).toEqual({ color: '#aa3300', logo: RENOVATIONS.logo_url });
  });

  it('opens blank without any template, with the business’s logo and nothing to choose', async () => {
    const s = await setup();
    await s.list(NO_TEMPLATES);
    expect(s.templates().ready.value).toBe(true);
    expect(s.sent()).toEqual([]);
    expect(s.said()).toEqual(['lines']);
    expect(s.draft().templateId.value).toBe('');
    expect(s.templates().look.value).toEqual({ color: '', logo: BUSINESS_LOGO });
    expect(s.templates().canChoose.value).toBe(false);
  });

  it('opens blank when no template is for new documents, and «Standard» is one to go back to', async () => {
    const s = await setup();
    await s.list(templateList(COUNTER, WEDDINGS));
    expect(s.draft().templateId.value).toBe('');
    expect(s.templates().current.value).toBeNull();
    expect(s.templates().choices.value.map((choice) => [choice.id, choice.label, choice.checked])).toEqual([
      ['standard', 'Standard', true],
      ['t1', 'Renovations', false],
      ['t2', 'Weddings', false],
    ]);
    await s.templates().choose('t1');
    expect(s.said()).toEqual(['Scope', 'lines']);
    await s.templates().choose('standard');
    expect([s.said(), s.draft().notes.value, s.draft().templateId.value]).toEqual([['lines'], '', '']);
  });

  it('does not open without its texts when they cannot be read: says why, and «Retry» reads them again', async () => {
    const s = await setup();
    s.answerBy({ [TEMPLATE_READ]: [409, { error: { code: 'base.hub_busy', message: 'The business is busy.' } }] });
    await s.list();
    expect(s.templates().ready.value).toBe(false);
    expect(s.templates().failure.value).toBe('The business is busy.');
    s.answerBy({ [TEMPLATE_READ]: [200, RENOVATIONS] });
    s.templates().retry();
    await flush();
    expect(s.templates().failure.value).toBeNull();
    expect(s.said()).toEqual(['Scope', 'lines']);
  });

  it('says so when the list itself cannot be read, and opens once it can', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(LIST), 'base.hub_busy'));
    await flush();
    expect(s.templates().failure.value).toBe('msg base.hub_busy');
    const streams = s.net.streams.length;
    s.templates().retry();
    await s.reopen();
    expect(s.net.streams.length).toBeGreaterThan(streams);
    await s.list(NO_TEMPLATES, 2);
    expect([s.templates().ready.value, s.templates().failure.value]).toEqual([true, null]);
  });

  it('with nothing written, choosing another brings its texts', async () => {
    const s = await setup();
    await s.list();
    await s.templates().choose('t1');
    expect(s.sent()).toHaveLength(1);
    s.answerBy({ [TEMPLATE_READ]: [200, WEDDINGS] });
    await s.templates().choose('t2');
    expect(s.said()).toEqual(['lines', 'Deposit']);
    expect([s.draft().notes.value, s.draft().noteShown.value]).toEqual(['', false]);
    expect([s.draft().templateId.value, s.draft().dirty.value]).toEqual(['t2', false]);
    expect(s.templates().look.value).toEqual({ color: '#225588', logo: BUSINESS_LOGO });
  });

  it('with something written, choosing another changes only the logo and the colour', async () => {
    const s = await setup();
    await s.list();
    s.draft().customerName.value = 'Bodas Mar';
    await s.templates().choose('t2');
    expect(s.said()).toEqual(['Scope', 'lines']);
    expect(s.draft().notes.value).toBe('Thank you');
    expect(s.templates().look.value.color).toBe('#225588');
    expect(s.sent().map((sent) => sent.query)).toEqual([{ template_id: 't1' }]);
  });

  it('what is written while the other is read stays', async () => {
    const s = await setup();
    await s.list();
    let reply!: (response: Response) => void;
    s.answerBy({ [TEMPLATE_READ]: () => new Promise((done) => (reply = done)) });
    const choosing = s.templates().choose('t2');
    await flush();
    s.draft().customerName.value = 'Bodas Mar';
    reply(Response.json(WEDDINGS));
    await choosing;
    expect(s.said()).toEqual(['Scope', 'lines']);
    expect(s.draft().templateId.value).toBe('t2');
  });

  it('one that cannot be read changes nothing', async () => {
    const s = await setup();
    await s.list();
    s.answerBy({});
    await s.templates().choose('t2');
    expect([s.said(), s.draft().templateId.value]).toEqual([['Scope', 'lines'], 't1']);
  });

  it('takes the template just saved from it, and stays with nothing to lose when nothing was written', async () => {
    const s = await setup();
    await s.list();
    s.templates().adopt({ ...WEDDINGS, blocks: RENOVATIONS.blocks, notes: RENOVATIONS.notes });
    expect([s.draft().templateId.value, s.draft().dirty.value, s.said()]).toEqual(['t2', false, ['Scope', 'lines']]);
    s.draft().customerName.value = 'Bodas Mar';
    s.templates().adopt(RENOVATIONS);
    expect([s.draft().templateId.value, s.draft().customerName.value]).toEqual(['t1', 'Bodas Mar']);
  });

  it('whoever may not read the templates writes a blank one at once', async () => {
    const s = await setup({}, withMenu('invoice', { ...OWNER, permissions: ['invoice.add_invoice'] }));
    expect(s.templates().ready.value).toBe(true);
    expect(s.params(LIST)).toEqual([]);
    expect(s.templates().canChoose.value).toBe(false);
  });
});

describe('useSheetTemplates: a saved document', () => {
  it('shows its own template, and another chosen is kept apart until it is saved', async () => {
    const s = await setup({ fresh: false, own: () => 't2' });
    expect(s.templates().ready.value).toBe(true);
    expect(s.templates().look.value).toEqual({ color: '', logo: '' });
    await s.list();
    expect(s.sent()).toEqual([]);
    expect(s.templates().look.value.color).toBe('#225588');
    expect([s.draft().templateId.value, s.draft().dirty.value]).toEqual(['', false]);
    await s.templates().choose('t1');
    expect([s.draft().templateId.value, s.draft().dirty.value, s.said()]).toEqual(['t1', true, ['lines']]);
    expect(s.templates().look.value.color).toBe('#aa3300');
    await s.templates().choose('t2');
    expect([s.draft().templateId.value, s.draft().dirty.value]).toEqual(['', false]);
    expect(s.templates().choices.value.map((choice) => choice.id)).toEqual(['t1', 't2']);
  });

  it('without one of its own it shows the one for new documents', async () => {
    const s = await setup({ fresh: false, own: () => undefined });
    await s.list();
    expect(s.templates().current.value?.id).toBe('t1');
    await s.templates().choose('t1');
    expect(s.draft().dirty.value).toBe(false);
    await s.templates().choose('t2');
    expect(s.draft().templateId.value).toBe('t2');
    await s.templates().choose('t1');
    expect([s.draft().templateId.value, s.draft().dirty.value]).toEqual(['', false]);
  });

  it('takes the template saved from it as something to save, but not the one it already shows', async () => {
    const s = await setup({ fresh: false, own: () => 't2' });
    await s.list();
    s.templates().adopt(WEDDINGS);
    expect(s.draft().dirty.value).toBe(false);
    s.templates().adopt({ ...WEDDINGS, id: 't9' });
    expect([s.draft().templateId.value, s.draft().dirty.value]).toEqual(['t9', true]);
    const without = await setup({ fresh: false, own: () => undefined });
    await without.list(NO_TEMPLATES);
    without.templates().adopt(RENOVATIONS);
    expect(without.draft().dirty.value).toBe(false);
    without.templates().adopt({ ...WEDDINGS, id: 't9' });
    expect(without.draft().templateId.value).toBe('t9');
  });

  it('one deleted elsewhere is no longer chosen', async () => {
    const s = await setup({ fresh: false, own: () => 't1' });
    await s.list();
    await s.templates().choose('t2');
    await s.list(templateList(RENOVATIONS), 2);
    expect([s.draft().templateId.value, s.templates().current.value?.id]).toEqual(['', 't1']);
  });
});

describe('useSheetTemplates: who does what', () => {
  it('the invoice of a quote shows the quote’s, and no other is chosen or taken', async () => {
    const s = await setup({ fresh: false, fixed: true, own: () => 't2' });
    await s.list();
    expect(s.templates().look.value.color).toBe('#225588');
    expect(s.templates().canChoose.value).toBe(false);
    s.templates().adopt(RENOVATIONS);
    expect(s.draft().templateId.value).toBe('');
  });

  it('whoever keeps the numbering saves templates; an employee only chooses them', async () => {
    const owner = await setup();
    expect(owner.templates().canKeep).toBe(true);
    const s = await setup({}, EMPLOYEE);
    await s.list();
    expect([s.templates().canKeep, s.templates().canChoose.value]).toEqual([false, true]);
  });
});
