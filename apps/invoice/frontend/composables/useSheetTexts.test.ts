import { describe, expect, it } from 'vitest';

import { RENOVATIONS, RENOVATIONS_SENT } from '../__tests__/template';
import { useSheetTexts } from './useSheetTexts';

const titles = (texts: ReturnType<typeof useSheetTexts>) => texts.blocks.value.map((block) => (block.kind === 'lines' ? 'lines' : block.title));

describe('useSheetTexts', () => {
  it('starts with the table alone, no footnote and no template', () => {
    const texts = useSheetTexts();
    expect([titles(texts), texts.notes.value, texts.noteShown.value, texts.templateId.value]).toEqual([['lines'], '', false, '']);
    expect(texts.payload()).toEqual({ notes: '', blocks: [] });
  });

  it('writes what a document or a template says, or nothing at all', () => {
    const texts = useSheetTexts();
    texts.write(RENOVATIONS);
    expect([titles(texts), texts.notes.value, texts.noteShown.value]).toEqual([['Scope', 'lines'], 'Thank you', true]);
    texts.write(RENOVATIONS, 't1');
    expect(texts.templateId.value).toBe('t1');
    texts.write(null);
    expect([titles(texts), texts.notes.value, texts.noteShown.value, texts.templateId.value]).toEqual([['lines'], '', false, '']);
  });

  it('sends its footnote trimmed, none once removed, its blocks, and the template chosen', () => {
    const texts = useSheetTexts();
    texts.write({ ...RENOVATIONS, notes: ' Thank you ' });
    expect(texts.payload()).toEqual({ notes: 'Thank you', blocks: RENOVATIONS_SENT });
    texts.noteShown.value = false;
    texts.templateId.value = 't2';
    expect(texts.payload()).toEqual({ template_id: 't2', notes: '', blocks: RENOVATIONS_SENT });
  });

  it('tells each of its changes apart', () => {
    const texts = useSheetTexts();
    const seen = new Set<string>();
    const note = () => seen.add(JSON.stringify(texts.written()));
    note();
    texts.write(RENOVATIONS);
    note();
    texts.notes.value = 'Other';
    note();
    texts.noteShown.value = false;
    note();
    texts.templateId.value = 't2';
    note();
    expect(seen.size).toBe(5);
  });
});
