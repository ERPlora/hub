import { toast } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import type { SheetBlock } from '../lib/sheetBlocks';
import { useSheetBlocks } from './useSheetBlocks';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<object>()), toast: vi.fn(() => 'toast-1') }));
beforeEach(() => vi.mocked(toast).mockClear());

const t = (key: string, params: Record<string, unknown> = {}) => `${key}${Object.keys(params).length ? ` ${JSON.stringify(params)}` : ''}`;
const text = (uid: number, title: string): SheetBlock => ({ uid, kind: 'text', title, body: `${title} body` });

function setup(list: SheetBlock[] = [text(2, 'Object'), { uid: 1, kind: 'lines' }, text(3, 'Not included'), { uid: 4, kind: 'annex', title: 'Annex', body: 'Report' }], noteShown = true) {
  const blocks = ref<SheetBlock[]>(list);
  const shown = ref(noteShown);
  const notes = ref('Thanks');
  const sheet = useSheetBlocks({ blocks, noteShown: shown, notes }, { t, payment: () => 'Bank transfer to ES12 3456' });
  const uids = () => blocks.value.map((block) => block.uid);
  return { blocks, shown, notes, sheet, uids };
}

describe('useSheetBlocks', () => {
  it('splits what it paints around the table, with the footnote above the first annex after the totals', () => {
    const s = setup();
    expect(s.sheet.before.value.map((child) => child.key)).toEqual(['block-2']);
    expect(s.sheet.after.value.map((child) => child.key)).toEqual(['block-3', 'footnote', 'block-4']);
    s.shown.value = false;
    expect(s.sheet.after.value.map((child) => child.key)).toEqual(['block-3', 'block-4']);
  });

  it('inserts each kind where its «+» stands: a titled text, the payment terms with the business’s, an annex', () => {
    const s = setup();
    s.sheet.insert(0, 'text');
    s.sheet.insert(2, 'payment');
    s.sheet.insert(6, 'annex');
    expect(s.blocks.value.map((block) => (block.kind === 'lines' ? 'lines' : [block.kind, block.title, block.body]))).toEqual([
      ['text', '', ''],
      ['text', 'Object', 'Object body'],
      ['text', 'invoice.sheet.blocks.paymentTitle', 'Bank transfer to ES12 3456'],
      'lines',
      ['text', 'Not included', 'Not included body'],
      ['annex', 'Annex', 'Report'],
      ['annex', '', ''],
    ]);
  });

  it('shows the footnote under the totals wherever its «+» stood', () => {
    const s = setup(undefined, false);
    s.notes.value = '';
    s.sheet.insert(0, 'footnote');
    expect(s.shown.value).toBe(true);
    expect(s.uids()).toEqual([2, 1, 3, 4]);
  });

  it('moves a block across the table from its menu, duplicates it and removes it with a notice that puts it back', () => {
    const s = setup();
    s.sheet.act(2, 'down');
    expect(s.uids()).toEqual([1, 2, 3, 4]);
    s.sheet.act(3, 'duplicate');
    expect(s.uids()).toEqual([1, 2, 3, 5, 4]);
    s.sheet.act(3, 'remove');
    expect(s.uids()).toEqual([1, 2, 5, 4]);
    const notice = vi.mocked(toast).mock.calls[0][0];
    expect([notice.message, notice.action?.label]).toEqual(['invoice.sheet.removed.block', 'invoice.sheet.removed.undo']);
    notice.action?.run();
    expect(s.uids()).toEqual([1, 2, 3, 5, 4]);
  });

  it('keeps what is typed into a block', () => {
    const s = setup();
    s.sheet.update({ uid: 3, kind: 'text', title: 'Excluded', body: 'Hosting' });
    expect(s.blocks.value[2]).toEqual({ uid: 3, kind: 'text', title: 'Excluded', body: 'Hosting' });
  });

  it('takes away the footnote with a notice that brings it back as it was', () => {
    const s = setup();
    s.sheet.removeFootnote();
    expect(s.shown.value).toBe(false);
    vi.mocked(toast).mock.calls[0][0].action?.run();
    expect([s.shown.value, s.notes.value]).toEqual([true, 'Thanks']);
  });

  it('takes the order of a drop in each group, with the footnote painted among them left out', () => {
    const s = setup();
    s.sheet.drop('after', 2, 0);
    expect(s.uids()).toEqual([2, 1, 4, 3]);
  });

  it('moves a block with the keyboard, the table counting as one place', () => {
    const s = setup();
    s.sheet.keyboard.onKeydown(3, new KeyboardEvent('keydown', { key: ' ' }));
    expect(s.sheet.keyboard.announcement.value).toBe('invoice.sheet.move.lifted {"name":"Not included"}');
    s.sheet.keyboard.onKeydown(3, new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(s.uids()).toEqual([2, 3, 1, 4]);
  });
});
