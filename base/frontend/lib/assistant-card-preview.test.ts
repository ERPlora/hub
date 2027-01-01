// A dangerous write's card says, under «What will happen», what it will do as the Hub reads it for the person before the
// yes (an invoice: its next number, its base, its tax and its total), its amounts in the business's currency though the
// tab does not know the business yet; one whose preview cannot be read is no card, and says why.
import type { AssistantField } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import { beforeEach, expect, it, vi } from 'vitest';

import { type Drawn, drawnCard } from './assistant-card-preview';

const DELETE = { operation: 'demo.item.delete', app: 'demo', app_name: 'Ejemplos', input: { id: 'i1' }, summary: 'Borrar la mesa del jardín' };
const WILL_HAPPEN: AssistantField[] = [
  { name: 'next_number', label: 'Siguiente número', kind: 'text', value: 'QAMAN-2026-000006' },
  { name: 'total_amount', label: 'Total', kind: 'money', value: 4356 },
];
const EURO = { currency: 'EUR', decimals: 2 };

const words = vi.fn();
const preview = vi.fn();
const answers: Record<string, typeof words> = { 'base.operation.words': words, 'base.operation.preview': preview };
/** The tab follows no business yet, as when the assistant is asked right after the page opens. */
const client = {
  api: { call: (operation: string, input: unknown) => answers[operation](operation, input) },
  stream: { subscribe: () => Object.assign(() => undefined, { id: 's1' }) },
} as unknown as LiveClient;
const drawn = (write: Drawn = DELETE) => drawnCard(client, write, (key) => key);

beforeEach(() => {
  words.mockReset().mockResolvedValue({ risk: 'high', fields: {}, money: EURO });
  preview.mockReset().mockResolvedValue({ preview: WILL_HAPPEN });
  document.documentElement.lang = 'es';
});

it('of a dangerous write says what it will do, read by the Hub with what will be sent, in the currency of the business', async () => {
  expect(await drawn()).toMatchObject({ risk: 'high', preview: WILL_HAPPEN, money: EURO });
  expect(preview).toHaveBeenCalledExactlyOnceWith('base.operation.preview', { operation: 'demo.item.delete', input: '{"id":"i1"}' });
});

it('of a dangerous write whose app declares nothing it will do has its data alone', async () => {
  preview.mockResolvedValue({ preview: null });
  expect(await drawn()).toMatchObject({ risk: 'high', preview: null });
});

it('of a normal write asks for nothing it will do: it is a single line', async () => {
  words.mockResolvedValue({ risk: 'normal', fields: {}, money: EURO });
  expect(await drawn({ ...DELETE, operation: 'demo.item.create', input: { name: 'Mesa' } })).not.toHaveProperty('preview');
  expect(preview).not.toHaveBeenCalled();
});

it('is none when what the write will do cannot be read, and says why', async () => {
  const error = new ApiError(409, 'invoice.issue_date_in_future', 'La fecha de emisión no puede ser futura.');
  preview.mockRejectedValue(error);
  expect(await drawn()).toEqual({ refused: error });
});
