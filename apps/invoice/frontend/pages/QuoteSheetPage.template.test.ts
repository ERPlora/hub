// The quote's sheet and its template (INVOICE-F39): a new one starts with its texts, its logo and its colour and is saved
// with it; on a saved one another chosen changes only its logo and its colour; the sheet is saved as a template.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business, click, flush, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { screen } from '../__tests__/screen';
import { overlayStub } from '../__tests__/sheet';
import { NO_TEMPLATES, RENOVATIONS, RENOVATIONS_SENT, TEMPLATE_READ, templateList, WEDDINGS } from '../__tests__/template';
import TemplateFormModal from '../components/TemplateFormModal.vue';
import { plain } from '../lib/format';
import type { QuoteOut, TemplateRowOut } from '../../../../frontend/generated/operation-types/invoice';
import QuoteSheetPage from './QuoteSheetPage.vue';

vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
vi.mock('../../../../base/frontend/lib/desktop', () => import('../__tests__/screen'));
beforeEach(() => Object.assign(screen, { phone: false, desktop: true }));

const CREATE = '/api/invoice/quotes';
const UPDATE = '/api/invoice/quotes/update';
const WRITER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_quote', 'invoice.add_quote'] });
const KEEPER = withMenu('invoice', { ...WRITER, permissions: [...WRITER.permissions, 'invoice.manage_series'] });
const DRAFT: QuoteOut = { ...QUOTE, status: 'draft', customer_id: null, template: { id: 't2', name: 'Weddings' } };

async function setup(options: { id?: string; list?: { templates: TemplateRowOut[] }; session?: typeof OWNER; detail?: [number, unknown] } = {}) {
  const { id, list = templateList(), session = KEEPER } = options;
  const m = await mountInvoice(QuoteSheetPage, {
    path: id ? `/invoice/quotes/${id}` : '/invoice/quotes/new',
    props: id ? { id } : {},
    session,
    stubs: { IonPopover: overlayStub('IonPopover') },
    answers: { [TEMPLATE_READ]: options.detail ?? [200, RENOVATIONS] },
  });
  await m.live();
  await m.result('base.business.get', business({ logo_url: WEDDINGS.logo_url }));
  await m.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
  await m.result('invoice.template.list', list);
  await flush();
  if (id) await m.result('invoice.quote.get', DRAFT);
  const color = () => (m.find('quote-sheet-paper').element as HTMLElement).style.getPropertyValue('--invoice-paper-color');
  const logo = () => (m.find('sheet-logo').exists() ? m.find('sheet-logo').attributes('src') : '');
  const texts = () => m.wrapper.findAll('textarea').map((field) => (field.element as HTMLTextAreaElement).value);
  async function pick(opener: string, option: string): Promise<void> {
    await click(m.find(opener).element);
    await click(m.find(`sheet-template-menu-${option}`).element);
    await flush();
  }
  async function save(path: string): Promise<Record<string, unknown>> {
    m.answerBy({ [path]: [200, { ...DRAFT, id: 'q9' }], [TEMPLATE_READ]: [200, WEDDINGS] });
    await click(m.find('quote-sheet-save').element);
    await flush();
    return m.sent().find((sent) => sent.path === path)?.body as Record<string, unknown>;
  }
  async function fill(): Promise<void> {
    await m.find('sheet-customer-name').setValue('Bodas Mar');
    await m.find('sheet-row-1-description').setValue('Work');
    await m.find('sheet-row-1-price').setValue('40');
    await flush();
  }
  return { ...m, color, logo, texts, pick, save, fill };
}

describe('QuoteSheetPage: a new quote and its template', () => {
  it('starts with the texts, the logo and the colour of the template for new documents, and is saved with it', async () => {
    const s = await setup();
    expect([s.color(), s.logo()]).toEqual(['#aa3300', RENOVATIONS.logo_url]);
    expect(s.texts()).toEqual(expect.arrayContaining(['Materials not included', 'Thank you']));
    expect(plain(s.find('sheet-template').text())).toBe('Renovations');
    await s.fill();
    expect(await s.save(CREATE)).toMatchObject({ template_id: 't1', notes: 'Thank you', blocks: RENOVATIONS_SENT });
  });

  it('waits for its texts with the shape of the sheet, and says so when they cannot be read', async () => {
    const s = await setup({ detail: [503, { error: { code: 'base.hub_busy', message: '' } }] });
    expect(s.find('quote-sheet-paper').exists()).toBe(false);
    expect(s.find('quote-sheet-loading').exists()).toBe(false);
    expect(s.find('sheet-start-failure').text()).toContain('The templates could not be read');
    expect(s.find('quote-sheet-save').exists()).toBe(false);
    s.answerBy({ [TEMPLATE_READ]: [200, RENOVATIONS] });
    await click(s.find('sheet-start-retry').element);
    await flush();
    expect(s.color()).toBe('#aa3300');
  });

  it('without templates is as it was: the business’s logo, the theme’s colour, no texts and nothing to choose', async () => {
    const s = await setup({ list: NO_TEMPLATES });
    expect([s.color(), s.logo()]).toEqual(['', WEDDINGS.logo_url]);
    expect(s.find('sheet-template').exists()).toBe(false);
    await s.fill();
    const body = await s.save(CREATE);
    expect(body).toMatchObject({ notes: '', blocks: [] });
    expect(body).not.toHaveProperty('template_id');
  });

  it('an employee without templates finds neither the list nor «⋮»', async () => {
    const s = await setup({ list: NO_TEMPLATES, session: WRITER });
    expect([s.find('sheet-template').exists(), s.find('sheet-more').exists(), s.wrapper.findComponent(TemplateFormModal).exists()]).toEqual([false, false, false]);
  });
});

describe('QuoteSheetPage: a saved quote and its template', () => {
  it('another one chosen in the bar changes its look and not its texts, and «Save» keeps it', async () => {
    const s = await setup({ id: 'q1' });
    expect([s.color(), s.logo()]).toEqual(['#225588', WEDDINGS.logo_url]);
    const before = s.texts();
    await s.pick('sheet-template', 't1');
    expect([s.color(), s.logo(), s.texts()]).toEqual(['#aa3300', RENOVATIONS.logo_url, before]);
    expect(await s.save(UPDATE)).toMatchObject({ quote_id: 'q1', template_id: 't1', notes: QUOTE.notes });
  });

  it('saved without choosing another names none', async () => {
    const s = await setup({ id: 'q1' });
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    expect(await s.save(UPDATE)).not.toHaveProperty('template_id');
  });

  it('on a tablet it is chosen in «⋮»', async () => {
    screen.desktop = false;
    const s = await setup({ id: 'q1' });
    expect(s.find('sheet-template').exists()).toBe(false);
    await s.pick('sheet-more', 't1');
    expect(s.color()).toBe('#aa3300');
  });

  it('«⋮ › Save as template» opens the window, for whoever keeps the templates', async () => {
    const s = await setup({ id: 'q1' });
    await s.pick('sheet-more', 'keep');
    expect(s.wrapper.findComponent(TemplateFormModal).props('open')).toBe(true);
  });

  it('an answered one shows its A4, with no template to choose', async () => {
    const s = await setup({ id: 'q1' });
    await s.result('invoice.quote.get', { ...DRAFT, status: 'accepted' }, {}, 2);
    expect([s.find('sheet-template').exists(), s.find('sheet-more').exists()]).toEqual([false, false]);
  });
});
