// What the app of a write declares that its card says (the sentence to read out to a customer, the apps that go off with
// another, the change of a charge in cash) comes from the Hub with the check, as data of the card: never only in the
// sentence the model writes.
import { type AssistantCard, type AssistantField, type AssistantPageTool, cardLine, fieldLines, pageReply } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { OWNER } from '../__tests__/mount-base';
import { OPERATIONS_INDEX } from '../__tests__/operations-index';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';

const SENTENCE = 'Quiero recibir ofertas y novedades de este negocio por este canal. Puedo darme de baja cuando quiera.';
const text = (name: string, label: string, value: string): AssistantField => ({ name, label, kind: 'text', value });
const money = (name: string, label: string, value: number): AssistantField => ({ name, label, kind: 'money', value });

const written = vi.fn();
const check = vi.fn();
const words = vi.fn();
let cards: AssistantCard[];
const answers: Record<string, (input: unknown) => unknown> = {
  'base.operation.check': check,
  'base.operation.words': words,
  'base.operation.preview': () => ({ preview: null }),
  'base.operation.index': () => ({ index: OPERATIONS_INDEX }),
};
const client = {
  api: { call: async (operation: string, input: unknown) => (answers[operation] ?? written)(input) },
  stream: { subscribe: () => Object.assign(() => undefined, { id: 's1' }) },
} as unknown as LiveClient;

/** The writes of one assistant, the person saying yes to every card. */
function assistant() {
  const page = assistantPage(() => ({ ...OWNER, apps: [{ label: 'demo', state: 'on' }] }));
  const tool = assistantBrowser(page).tools(client).find(({ name }) => name === 'hub_write') as AssistantPageTool;
  const confirm = async (card: AssistantCard) => (cards.push(card), { call_id: 'p1', accepted: true });
  return async (input: Record<string, unknown>, files = pageCall().files) =>
    ((await tool.run({ operation: 'demo.item.create', input, summary: 'Lo que dice el modelo' }, new AbortController().signal, pageCall({ confirm, files }))) as ReturnType<typeof pageReply>).parts;
}

const format = { locale: 'es', t: (key: string) => key };
/** The lines of the card under the sentence of the model. */
async function linesOf(input: Record<string, unknown>, files = pageCall().files): Promise<string[]> {
  await assistant()(input, files);
  const [card] = cards;
  const lines = card.risk === 'high' ? fieldLines(card.fields, format).slice(1) : cardLine(card, format).split('\n').slice(2);
  return lines.map((line) => line.replace(/\s/g, ' '));
}

beforeEach(() => {
  cards = [];
  written.mockReset().mockResolvedValue({ id: 'i1' });
  check.mockReset().mockResolvedValue({ refused: null, said: null });
  words.mockReset().mockResolvedValue({ risk: 'normal', fields: {}, answer: {}, money: { currency: 'EUR', decimals: 2 } });
  document.documentElement.lang = 'es';
});
afterEach(() => {
  forgetHubHome();
  document.documentElement.lang = '';
});

describe('the data an app declares for the card of its write', () => {
  it('has the sentence to read out to a customer, whole, whatever the model wrote', async () => {
    check.mockResolvedValue({ refused: null, said: [text('customer', 'Cliente', 'Carmen Ruiz'), text('channel', 'Canal', 'WhatsApp'), text('notice_text', 'Léelo en voz alta', SENTENCE)] });
    expect(await linesOf({ customer: 'Carmen Ruiz', channel: 'whatsapp' })).toEqual(['Cliente: Carmen Ruiz', 'Canal: WhatsApp', `Léelo en voz alta: ${SENTENCE}`]);
  });

  it('names on a dangerous one the apps that go off too, each datum in its line', async () => {
    words.mockResolvedValue({ risk: 'high', fields: {}, answer: {} });
    const along = 'Citas y Servicios se desactivan con ella: solo las necesitaba Reservas online.';
    check.mockResolvedValue({ refused: null, said: [text('app', 'App', 'Reservas online'), text('along', 'Otras apps', along)] });
    expect(await linesOf({ app: 'online_booking' })).toEqual(['App: Reservas online', `Otras apps: ${along}`]);
  });

  it('says the total and the change of a charge in cash in the currency of the business', async () => {
    const payments: AssistantField = { name: 'payments', label: 'Pagos', kind: 'list', named: true, value: [{ method: 'Efectivo', amount: { kind: 'money', value: 1070 } }] };
    check.mockResolvedValue({ refused: null, said: [money('total', 'Total', 1070), payments, money('tendered_total', 'Entregado', 5000), money('change_total', 'Cambio', 3930)] });
    expect(await linesOf({ payments: [{ method: 'cash', tendered: 5000 }], order_version: 3 })).toEqual([
      'Total: 10,70 €',
      'Pagos: Efectivo · 10,70 €',
      'Entregado: 50,00 €',
      'Cambio: 39,30 €',
    ]);
  });

  it('keeps the page’s own words of a list the app does not say and the name of an attached file', async () => {
    words.mockResolvedValue({ risk: 'normal', fields: {}, answer: {} });
    const said = [{ name: 'tags', label: 'Etiquetas', kind: 'list', value: ['a', 'b'] }, { name: 'photo', label: 'Foto', kind: 'empty', value: '' }, { name: 'note', label: 'Nota', kind: 'empty', value: '' }];
    check.mockResolvedValue({ refused: null, said });
    const files = [{ name: 'mesa.png', mime: 'image/png', data: 'iVBORw0x' }];
    expect(await linesOf({ tags: ['a', 'b'], photo: { $attachment: 'mesa.png' }, note: '' }, files)).toEqual(['Tags: a, b', 'Photo: mesa.png (6 B)', 'Note: —']);
  });

  it('is said again on the card of a write sent again after its answer was lost', async () => {
    embedHubHome({ attempt_keys: { 'demo.item.create': ['attempt_key'] } });
    check.mockResolvedValue({ refused: null, said: [text('notice_text', 'Léelo en voz alta', SENTENCE)] });
    written.mockRejectedValueOnce(new ApiError(0, 'network_error', 'Failed to fetch'));
    const write = assistant();
    await write({ name: 'Mesa' });
    await write({ name: 'Mesa' });
    expect(check).toHaveBeenCalledOnce();
    expect(cards).toHaveLength(2);
    expect(cards[1]).toEqual(cards[0]);
    expect(cardLine(cards[1], format)).toContain(SENTENCE);
  });

  it('that cannot be known draws no card: nothing is confirmed blind, and the model hears why', async () => {
    check.mockRejectedValue(new ApiError(0, 'network_error', 'Failed to fetch'));
    const { answer, ran } = await assistant()({ name: 'Mesa' });
    expect([cards, written.mock.calls, ran?.outcome]).toEqual([[], [], 'error']);
    expect(answer).toMatchObject({ error: { code: 'network_error' } });
  });
});
