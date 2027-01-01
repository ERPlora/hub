// The assistant that works from the browser: its model asks for an operation and this page calls it, with the same API
// and session as the screens. A read runs at once; a write, only after the person says yes to its card.
import { type AssistantCard, type AssistantPageTool, type Decision, type PageCall, pageReply } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import { createShellI18n, type SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import { openMenu } from '../__tests__/app-menu';
import { assistantPage } from '../__tests__/assistant-page';
import { datumWords } from '../__tests__/datum-words';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { OWNER } from '../__tests__/mount-base';
import { pageCall } from '../__tests__/page-call';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { AskApproval } from './approval';
import { assistantBrowser } from './assistant-browser';
import { ROLE_DENIED } from './assistant-reach';
import { HANDED } from './assistant-read-file';
import type { Translate } from './translate';
import { MAX_RESULT_CHARS } from './assistant-result-cut';

const ME: SessionMe = {
  ...OWNER,
  language: 'es',
  menu: [{ id: 'demo', label: 'Ejemplos', items: [{ path: '/demo/items', label: 'Artículos', icon: '' }] }],
  apps: [
    { label: 'demo', state: 'on' },
    { label: 'sale', state: 'off' },
  ],
};
const QUESTION = { operation: 'demo.item.create', label: 'Create an item', fingerprint: 'f'.repeat(64) };
const elevation = new ApiError(403, 'requires_elevation', 'x', undefined, { approval: QUESTION });

const call = vi.fn();
/** The tab already follows the business, whose last answer a new listener hears at once. */
const subscribe: LiveClient['stream']['subscribe'] = (op, _params, listener) => {
  if (op === 'base.business.get') listener({ type: 'result', data: { timezone: 'Asia/Tokyo' }, rev: 1 });
  return Object.assign(() => undefined, { id: 's1' });
};
/** What the card is written with, and what the role of the person reaches, apart from what the assistant calls. */
const words = vi.fn();
const reach = vi.fn();
const preview = vi.fn();
/** What the server knows against a write before its card. */
const checked = vi.fn();
const apart: Record<string, typeof call> = {
  'base.operation.words': words,
  'base.operation.reach': reach,
  'base.operation.preview': preview,
  'base.operation.check': checked,
};
const api = { call: (operation: string, input: unknown) => (apart[operation] ?? call)(operation, input) };
const client = { api, stream: { subscribe } } as unknown as LiveClient;
let ask: AskApproval;
let cards: AssistantCard[];
/** What the person attached in the conversation of the call. */
let attached: PageCall['files'];

const PAGE = assistantPage(() => ME);

const browser = () => assistantBrowser(PAGE, (question) => ask(question));
const tool = (name: string) => browser().tools(client).find((offered) => offered.name === name) as AssistantPageTool;

/** What the tool `name` answers the model, and the receipt it leaves; the person answers `accepted` to a card. */
async function run(name: string, args: Record<string, unknown>, accepted = true) {
  const confirm = async (card: AssistantCard): Promise<Decision> => {
    cards.push(card);
    return { call_id: 'p1', accepted };
  };
  const reply = await tool(name).run(args, new AbortController().signal, pageCall({ confirm, files: attached }));
  return (reply as ReturnType<typeof pageReply>).parts;
}

beforeEach(() => {
  cards = [];
  attached = [];
  ask = async () => null;
  call.mockReset();
  words.mockReset().mockResolvedValue({ risk: 'normal', fields: {}, answer: {} });
  checked.mockReset().mockResolvedValue({ refused: null });
  reach.mockReset().mockResolvedValue({ told: '', denied: [] });
  preview.mockReset().mockResolvedValue({ preview: null });
  document.documentElement.lang = 'es';
});
afterEach(() => {
  document.documentElement.lang = '';
  document.body.innerHTML = '';
});

describe('what the model is told', () => {
  it('is made here: the apps on, the operations and the language of the person', async () => {
    const { instructions, index, operations } = await browser().context(client);
    expect(index).toMatch(/^demo: .*item\(.*create!/m);
    expect(index).toMatch(/^base: /m);
    expect(index).not.toMatch(/^sale: /m);
    expect(operations).toContainEqual({ name: 'demo.item.list', kind: 'query', risk: null });
    expect(instructions).toMatch(/Spanish\.$/);
  });

  it('names last the apps that are off, with the names the Apps screen reads, and none of their operations', async () => {
    call.mockResolvedValue({ apps: [{ id: 'sale', name: 'Ventas', state: 'off' }] });
    const { index, operations } = await browser().context(client);
    expect(index).toMatch(/\n\nApps off: Ventas \(sale\)$/);
    expect(operations.some(({ name }) => name.startsWith('sale.'))).toBe(false);
    expect(call).toHaveBeenCalledExactlyOnceWith('base.app.list', {});
  });

  it('names the apps that are on by their id, their name and what each one is for, between the screens and the ones off', async () => {
    call.mockResolvedValue({
      apps: [
        { id: 'demo', name: 'Ejemplos', summary: 'Artículos para probar.', state: 'on' },
        { id: 'sale', name: 'Ventas', summary: 'Cobra en el TPV.', state: 'off' },
      ],
    });
    const { index } = await browser().context(client);
    expect(index).toMatch(
      /\/demo\/items — Artículos\n\nApps on, by id — the name the person calls each one: what it is for\ndemo — Ejemplos: Artículos para probar\.\n\nApps off: Ventas \(sale\)$/,
    );
  });

  it('has the time of the business, from what the tab already follows', async () => {
    const { instructions } = await browser().context(client);
    expect(instructions).toMatch(/^Now: \w+day \d{4}-\d{2}-\d{2} \d{2}:\d{2}, Asia\/Tokyo$/m);
    expect(call.mock.calls.map(([operation]) => operation)).toEqual(['base.app.list']);
  });

  it('says whom it serves and the writes their role does not let them run, before the time', async () => {
    reach.mockResolvedValue({ told: 'You talk to the «Camarero» of this business.', denied: ['demo.item.delete'] });
    const { instructions } = await browser().context(client);
    expect(instructions).toMatch(/\n\nYou talk to the «Camarero» of this business\.\n\nNow: /);
    expect(reach).toHaveBeenCalledExactlyOnceWith('base.operation.reach', {});
  });

  it('has the screens of the menu of the person below the operations', async () => {
    const { index } = await browser().context(client);
    expect(index).toMatch(/^demo: .*\n\nScreens:\n\/demo\/items — Artículos$/m);
    expect(tool('screen_read').description).toMatch(/`route` is one of the `Screens` of the index/);
  });

  it('fits in what erplora.com takes with every app of the Hub on and all their screens', async () => {
    const every = [...new Set(Object.keys(OPERATION_ROUTES).map((name) => name.split('.')[0]))].filter((app) => app !== 'base');
    const me: SessionMe = { ...ME, menu: every.flatMap((app) => openMenu(app, ['*'])), apps: every.map((label) => ({ label, state: 'on' })) };
    call.mockResolvedValue({ apps: every.map((id) => ({ id, name: 'N'.repeat(30), summary: 'S'.repeat(120), state: 'on' })) });
    const { index } = await assistantBrowser(assistantPage(() => me)).context(client);
    expect(index).toContain('\n/reservation/reservations — ');
    expect(index).toContain(`\nreservation — ${'N'.repeat(30)}: ${'S'.repeat(120)}\n`);
    expect(index.length).toBeLessThanOrEqual(30_000);
  });

  it('has five tools: what there is, a read and a write of the API, and the two of the screen', () => {
    expect(browser().turnUrl).toBe('/api/assistant/browser/turn');
    expect(browser().tools(client).map(({ name, parameters }) => [name, parameters.required])).toEqual([
      ['hub_describe', ['app']],
      ['hub_read', ['operation']],
      ['hub_write', ['operation', 'input', 'summary']],
      ['screen_read', undefined],
      ['screen_fill', ['fields']],
    ]);
  });

  it('keeps what it read of the screen from one round to the next, to fill it by its numbers', async () => {
    document.body.innerHTML = '<ion-app><ion-router-outlet><div class="ion-page"><ion-content></ion-content></div></ion-router-outlet></ion-app>';
    const assistant = browser();
    const { signal } = new AbortController();
    const inARound = (name: string) => assistant.tools(client).find((offered) => offered.name === name)!;
    await expect(inARound('screen_fill').run({ fields: [{ field: 1, value: 'x' }] }, signal, pageCall())).rejects.toThrow('Read the screen first');
    await inARound('screen_read').run({}, signal, pageCall());
    const filled = await inARound('screen_fill').run({ fields: [{ field: 1, value: 'x' }] }, signal, pageCall());
    expect(filled).toEqual(pageReply({ answer: { fields: [{ field: 1, status: 'missing' }] }, changedPage: false }));
  });
});

describe('hub_read', () => {
  it('calls the operation at once and answers what the server says, with no card', async () => {
    call.mockResolvedValue({ rows: [{ id: 'i1' }] });
    const { answer, ran } = await run('hub_read', { operation: 'demo.item.list', input: { search: 'mesa' } });
    expect(call).toHaveBeenCalledExactlyOnceWith('demo.item.list', { search: 'mesa' });
    expect(answer).toEqual({ operation: 'demo.item.list', result: { rows: [{ id: 'i1' }] } });
    expect(ran).toEqual({ operation: 'demo.item.list', kind: 'query', app: 'demo', app_name: 'Ejemplos', outcome: 'ok' });
    expect(cards).toEqual([]);
  });

  it('needs no input, and names the platform by its name', async () => {
    call.mockResolvedValue({});
    const { ran } = await run('hub_read', { operation: 'base.business.get' });
    expect(call).toHaveBeenCalledWith('base.business.get', {});
    expect(ran?.app_name).toBe('ERPlora');
  });

  it('cuts an answer too long for the model', async () => {
    call.mockResolvedValue({ rows: Array.from({ length: 500 }, (_, id) => ({ id, name: 'x'.repeat(80) })) });
    const { answer } = await run('hub_read', { operation: 'demo.item.list' });
    const { result } = answer as { result: { cut: string } };
    expect(JSON.stringify(result).length).toBeLessThanOrEqual(MAX_RESULT_CHARS);
    expect(result.cut).toContain('of the 500 rows');
  });

  it('tells the moments on the clock of the business', async () => {
    call.mockResolvedValue({ rows: [{ cancelled_at: '2026-12-31T20:00:00Z' }] });
    const { answer } = await run('hub_read', { operation: 'demo.item.list' });
    expect(answer).toEqual({ operation: 'demo.item.list', result: { rows: [{ cancelled_at: '2027-01-01T05:00:00+09:00 (Fri)' }] } });
  });

  it('refuses a write, which has its own tool, and what is not an operation', async () => {
    await expect(run('hub_read', { operation: 'demo.item.create' })).rejects.toThrow('use hub_write');
    await expect(run('hub_read', { operation: 'demo.item.nothing' })).rejects.toThrow('not an operation of the index');
    await expect(run('hub_read', { operation: 'toString' })).rejects.toThrow('not an operation of the index');
    expect(call).not.toHaveBeenCalled();
  });

  it('tells the model the API said no to this person', async () => {
    call.mockRejectedValue(new ApiError(403, 'permission_denied', 'No tienes permiso.'));
    const { answer, ran } = await run('hub_read', { operation: 'demo.item.list' });
    expect(answer).toEqual({ error: { code: 'permission_denied', message: 'No tienes permiso.' } });
    expect(ran?.outcome).toBe('refused');
  });

  it('hands the file it answers with under the answer, and the model hears its name, never its content', async () => {
    const content = btoa('\xEF\xBB\xBFName;SKU\nCana;BEB-01\n');
    call.mockResolvedValue({ filename: 'Productos-2026-12-31.csv', content_type: 'text/csv', rows: 1, content_base64: content });
    const { answer, ran, handed } = await run('hub_read', { operation: 'base.list.export', input: { format: 'csv' } });
    expect(handed).toEqual({ filename: 'Productos-2026-12-31.csv', content_type: 'text/csv', content });
    expect(answer).toEqual({
      operation: 'base.list.export',
      result: { filename: 'Productos-2026-12-31.csv', content_type: 'text/csv', rows: 1, handed: HANDED },
    });
    expect(ran?.outcome).toBe('ok');
  });
});

describe('hub_write', () => {
  const create = { operation: 'demo.item.create', input: { name: 'Mesa 4', price: 1250, at: '2026-12-31T20:00:00Z' }, summary: 'La mesa 4, por 12,50 €' };

  it('shows a card with its sentence and what will be sent, on the clock of the business, and runs with the yes', async () => {
    call.mockResolvedValue({ id: 'i1' });
    const { answer, ran } = await run('hub_write', create);
    expect(cards).toEqual([
      expect.objectContaining({ operation: 'demo.item.create', app: 'demo', app_name: 'Ejemplos', action: 'create', risk: 'normal', blocked: false }),
    ]);
    expect(cards[0].fields.map(({ value }) => value)).toEqual(['La mesa 4, por 12,50 €\n\nName: Mesa 4\nPrice: 1250\nAt: 1 ene 2027, 5:00']);
    expect(call).toHaveBeenCalledExactlyOnceWith('demo.item.create', create.input);
    expect(answer).toEqual({ operation: 'demo.item.create', result: { id: 'i1' } });
    expect(ran).toEqual({ operation: 'demo.item.create', kind: 'command', app: 'demo', app_name: 'Ejemplos', outcome: 'ok' });
  });

  it('says its data in the words of its operation', async () => {
    words.mockResolvedValue({ risk: 'normal', fields: { name: datumWords('Nombre') }, answer: {} });
    await run('hub_write', { ...create, input: { name: 'Mesa 4' } }, false);
    expect(words).toHaveBeenCalledExactlyOnceWith('base.operation.words', { operation: 'demo.item.create' });
    expect(cards[0].fields[0].value).toBe('La mesa 4, por 12,50 €\n\nNombre: Mesa 4');
  });

  it('that its app declares dangerous asks to type the word before it runs', async () => {
    words.mockResolvedValue({ risk: 'high', fields: { id: datumWords('Producto') }, answer: {} });
    await run('hub_write', { operation: 'demo.item.delete', input: { id: 'p1' }, summary: 'Borrar la mesa 4' }, false);
    expect(cards[0]).toMatchObject({ risk: 'high', confirm_word: 'base.assistant.card.confirmWord' });
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiError(409, 'invoice.issue_date_in_future', 'La fecha de emisión no puede ser futura.'), 'error'],
    [new ApiError(403, 'permission_denied', 'No tienes permiso.'), 'refused'],
  ])('that is dangerous shows no card and runs nothing when what it will do cannot be read: the model hears why (%s)', async (error, outcome) => {
    words.mockResolvedValue({ risk: 'high', fields: {} });
    preview.mockRejectedValue(error);
    const { answer, ran } = await run('hub_write', { operation: 'demo.item.delete', input: { id: 'p1' }, summary: 'Borrar la mesa 4' });
    expect([cards, call.mock.calls]).toEqual([[], []]);
    expect(answer).toMatchObject({ error: { code: error.code, message: error.message } });
    expect(ran?.outcome).toBe(outcome);
  });

  it('does nothing with the no, and the model hears it', async () => {
    const { answer, ran } = await run('hub_write', create, false);
    expect(call).not.toHaveBeenCalled();
    expect(answer).toEqual({ error: expect.objectContaining({ code: 'base.assistant_not_confirmed' }) });
    expect(ran?.outcome).toBe('cancelled');
  });

  it.each([undefined, '  '])('refuses a write with no sentence for the person (%j), without a card', async (summary) => {
    await expect(run('hub_write', { ...create, summary })).rejects.toThrow('`summary`');
    expect(cards).toEqual([]);
    expect(call).not.toHaveBeenCalled();
  });

  it('refuses a read, which has its own tool, without a card', async () => {
    await expect(run('hub_write', { operation: 'demo.item.list', input: {} })).rejects.toThrow('use hub_read');
    expect(cards).toEqual([]);
  });

  it('that a manager must approve asks for the approval and runs again', async () => {
    ask = async () => 'pass';
    call.mockRejectedValueOnce(elevation).mockResolvedValue({ id: 'i1' });
    const { answer } = await run('hub_write', create);
    expect(call).toHaveBeenCalledTimes(2);
    expect(answer).toEqual({ operation: 'demo.item.create', result: { id: 'i1' } });
  });

  it('that no manager approves is not done', async () => {
    call.mockRejectedValue(elevation);
    const { ran } = await run('hub_write', create);
    expect(call).toHaveBeenCalledTimes(1);
    expect(ran?.outcome).toBe('cancelled');
  });

  it('tells the model what the server found wrong, and the receipt why it failed', async () => {
    call.mockRejectedValue(new ApiError(422, 'invalid_payload', 'Revisa los datos.', { name: 'Ya existe.' }));
    const { answer, ran } = await run('hub_write', create);
    expect(answer).toMatchObject({ error: { code: 'invalid_payload', message: 'Revisa los datos.', fields: { name: 'Ya existe.' } } });
    expect([ran?.outcome, ran?.reason]).toEqual(['error', { es: 'Revisa los datos.' }]);
  });

  it('that the server refuses tells the model nothing was done and to send it again with the rest of its data as it was', async () => {
    call.mockRejectedValue(new ApiError(409, 'inventory.sku_taken', 'Ese SKU ya existe en el catálogo.', { sku: 'Ese SKU ya existe en el catálogo.' }));
    const { answer } = await run('hub_write', create);
    expect(answer).toEqual({
      error: { code: 'inventory.sku_taken', message: 'Ese SKU ya existe en el catálogo.', fields: { sku: 'Ese SKU ya existe en el catálogo.' } },
      note: 'This write did nothing. To send it again, change only what the error names and keep the rest of its input as it was: what the person said or attached still holds.',
    });
  });

  it('that the API says this person may not do carries no word about sending it again', async () => {
    call.mockRejectedValue(new ApiError(403, 'permission_denied', 'No tienes permiso.'));
    const { answer, ran } = await run('hub_write', create);
    expect([answer, ran?.outcome]).toEqual([{ error: { code: 'permission_denied', message: 'No tienes permiso.' } }, 'refused']);
  });

  it('that a read the server refuses carries no word about sending a write again', async () => {
    call.mockRejectedValue(new ApiError(404, 'not_found', 'No existe.'));
    const { answer } = await run('hub_read', { operation: 'demo.item.list' });
    expect(answer).toEqual({ error: { code: 'not_found', message: 'No existe.' } });
  });

  it('that could not even be sent tells the model what it lacks', async () => {
    call.mockRejectedValue(new TypeError('operation "demo.item.update" is missing the path parameter "id"'));
    const { answer, ran } = await run('hub_write', { operation: 'demo.item.update', input: {}, summary: 'Un cambio' });
    expect(answer).toEqual({ error: { code: 'invalid_payload', message: expect.stringContaining('path parameter "id"') } });
    expect(ran?.outcome).toBe('error');
  });
});

describe('the key of the attempt of a write', () => {
  const line = { operation: 'demo.item.add_line', input: { id: 'i1', text: 'Café' }, summary: 'Añadir un café' };
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const yes = async (card: AssistantCard): Promise<Decision> => (cards.push(card), { call_id: 'p1', accepted: true });
  const sentKeys = () => call.mock.calls.map(([, input]) => (input as { client_line_id?: string }).client_line_id);

  beforeEach(() => embedHubHome({ attempt_keys: { 'demo.item.add_line': ['client_line_id'] } }));
  afterEach(forgetHubHome);

  it.each([{}, { client_line_id: 'linea-1' }])('is put by the page in the field its schema marks, out of the card (%j)', async (written) => {
    call.mockResolvedValue({ id: 'l1' });
    await run('hub_write', { ...line, input: { ...line.input, ...written } });
    expect(cards[0].fields[0].value).toBe('Añadir un café\n\nId: i1\nText: Café');
    expect(call).toHaveBeenCalledExactlyOnceWith('demo.item.add_line', { ...line.input, client_line_id: expect.stringMatching(UUID) });
  });

  it('is the same when the model sends that write again after its answer was lost, so the server does it once', async () => {
    const write = tool('hub_write');
    const again = () => write.run(line, new AbortController().signal, pageCall({ confirm: yes }));
    call.mockRejectedValueOnce(new ApiError(0, 'network_error', 'Failed to fetch')).mockResolvedValue({ id: 'l1' });
    await again();
    await again();
    expect(sentKeys()).toEqual([expect.stringMatching(UUID), sentKeys()[0]]);
    await again();
    expect(sentKeys()[2]).not.toBe(sentKeys()[0]);
  });
});

describe('a file the person attached, in a write', () => {
  const upload = { operation: 'base.file.upload', input: { name: 'albaran.pdf', content_base64: { $attachment: 'albaran.pdf' } }, summary: 'Guardar el albarán' };

  it('goes whole to the API and by its name to the card, never to the model', async () => {
    attached = [{ name: 'albaran.pdf', mime: 'application/pdf', data: 'JVBERi0x' }];
    call.mockResolvedValue({ path: 'albaran.pdf' });
    const { answer } = await run('hub_write', upload);
    expect(call).toHaveBeenCalledExactlyOnceWith('base.file.upload', { name: 'albaran.pdf', content_base64: 'JVBERi0x' });
    expect(cards[0].fields[0].value).toContain('Content base64: albaran.pdf (6 B)');
    expect(JSON.stringify([cards, answer])).not.toContain('JVBERi0x');
  });

  it('that is not there is refused with no card and no call', async () => {
    await expect(run('hub_write', upload)).rejects.toThrow('no attachment "albaran.pdf"');
    expect(cards).toEqual([]);
    expect(call).not.toHaveBeenCalled();
  });
});

describe('the sentence of the card', () => {
  it.each([
    ['en', 'Booking for Marta Ruiz, 4 guests, Thursday, December 31 at 9:00\u202fPM, phone 600 123 456', 'Reserva para'],
    ['es', 'Reserva para Marta Ruiz, 4 personas, el jueves 31 de diciembre a las 21:00, teléfono 600 123 456', 'Booking for'],
  ] as const)('is asked with its example in the language of the person (%s)', (locale, example, other) => {
    const t = createShellI18n({ locale, messages: { en, es } }).global.t as Translate;
    const write = assistantBrowser({ ...PAGE, t }).tools(client).find(({ name }) => name === 'hub_write') as AssistantPageTool;
    const { summary } = write.parameters.properties as Record<string, { description: string }>;
    expect(summary.description).toContain(`«${example}»`);
    expect(summary.description).not.toContain(other);
  });
});

describe('a write their role does not let them run', () => {
  it('shows no card and calls nothing: the model hears it is out of their role, and the receipt that it was refused', async () => {
    reach.mockResolvedValue({ told: 'You talk to the «Camarero» of this business.', denied: ['demo.item.delete'] });
    const page = browser();
    await page.context(client);
    call.mockClear();
    const write = page.tools(client).find(({ name }) => name === 'hub_write') as AssistantPageTool;
    const confirm = vi.fn();
    const reply = await write.run({ operation: 'demo.item.delete', input: { id: 'x' }, summary: 'Borrar' }, new AbortController().signal, pageCall({ confirm }));
    const { answer, ran } = (reply as ReturnType<typeof pageReply>).parts;
    expect(confirm).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
    expect(answer).toEqual({ error: ROLE_DENIED });
    expect(ran?.outcome).toBe('refused');
  });
});

describe('an operation named with the «!» of the index', () => {
  it('is the same operation to the three tools of the API', async () => {
    call.mockResolvedValue({});
    const files = { 'demo.d.ts': async () => "export interface Operations {\n  'demo.item.create': X;\n}\n" };
    const [describeTool] = assistantBrowser(PAGE, undefined, files).tools(client);
    const told = await describeTool.run({ app: 'demo', operations: ['demo.item.create!'] }, new AbortController().signal, pageCall());
    expect(told).toContain("'demo.item.create': X");
    expect(told).not.toContain('Not an operation');
    await run('hub_read', { operation: 'demo.item.list!' });
    await run('hub_write', { operation: 'demo.item.create!', input: {}, summary: 'Un artículo' });
    expect(call.mock.calls.map(([operation]) => operation)).toEqual(['demo.item.list', 'demo.item.create']);
    expect(cards.map(({ operation, action }) => [operation, action])).toEqual([['demo.item.create', 'create']]);
  });
});

describe('an operation named without its app', () => {
  it('is the one of the index it can only be, to the three tools of the API', async () => {
    call.mockResolvedValue({});
    const files = { 'demo.d.ts': async () => "export interface Operations {\n  'demo.item.create': X;\n}\n" };
    const [describeTool] = assistantBrowser(PAGE, undefined, files).tools(client);
    expect(await describeTool.run({ app: 'demo', operations: ['item.create'] }, new AbortController().signal, pageCall())).toContain("'demo.item.create': X");
    await run('hub_read', { operation: 'item.list' });
    await run('hub_write', { operation: 'item.create', input: {}, summary: 'Un artículo' });
    expect(call.mock.calls.map(([operation]) => operation)).toEqual(['demo.item.list', 'demo.item.create']);
    expect(cards.map(({ operation }) => operation)).toEqual(['demo.item.create']);
  });

  it('is not one of an app that is off', async () => {
    await expect(run('hub_write', { operation: 'sale.create', input: {} })).rejects.toThrow('"sale.create" is not an operation of the index');
    expect(call).not.toHaveBeenCalled();
  });
});

describe('hub_describe', () => {
  it('answers the types of an app or, with none here, says why', async () => {
    const files = { 'demo.d.ts': async () => "export interface Operations {\n  'demo.item.list': X;\n}\n" };
    const [describeTool] = assistantBrowser(PAGE, undefined, files).tools(client);
    const signal = new AbortController().signal;
    expect(await describeTool.run({ app: 'demo' }, signal, pageCall())).toContain("'demo.item.list'");
    await expect(describeTool.run({ app: 'other' }, signal, pageCall())).rejects.toThrow('no definitions of the app "other"');
    expect(call).not.toHaveBeenCalled();
  });

  it('reads a short name in the app asked though another app has it too, and tells the ones it cannot read', async () => {
    const page = assistantPage(() => ({ ...ME, apps: [{ label: 'inventory', state: 'on' }, { label: 'verifactu', state: 'on' }] }));
    const line = "  'inventory.config.get': { input: NoInput; output: ConfigOut; };";
    const files = { 'inventory.d.ts': async () => `export interface Operations {\n${line}\n}\n` };
    const [describeTool] = assistantBrowser(page, undefined, files).tools(client);
    const told = await describeTool.run({ app: 'inventory', operations: ['config.get', 'product.erase'] }, new AbortController().signal, pageCall());
    expect(told).toContain(line);
    expect(told).toContain('// Not an operation of this app: product.erase\n');
  });
});
