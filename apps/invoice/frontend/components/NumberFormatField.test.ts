// «Number format» of a series and of the quotes' numbering: a list of the usual formats, each said as the number it
// gives with the prefix and the year, and «Other format», a field written with placeholders. What is saved is the same
// format text: a saved format that is in the list comes chosen, any other under «Other format».
import { describe, expect, it } from 'vitest';

import { ionValue, mountInvoice } from '../__tests__/mount-invoice';
import NumberFormatField from './NumberFormatField.vue';

const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];

async function setup(modelValue = '', more: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(NumberFormatField, {
    props: {
      modelValue,
      prefix: 'FACT',
      year: 2026,
      testid: 'series-format',
      name: 'format',
      'onUpdate:modelValue': (value: string) => m.wrapper.setProps({ modelValue: value }),
      ...more,
    },
    locale,
  });
  const list = () => m.inDoc('series-format');
  const other = () => m.inDoc('series-format-other');
  const options = () => [...(list()?.querySelectorAll('ion-select-option') ?? [])].map((o) => [prop(o, 'value'), o.textContent?.trim()]);
  const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
  return { ...m, list, other, options, emitted };
}

describe('NumberFormatField', () => {
  it('lists the usual formats as the number each gives with the prefix and the year, the default first and «Other format» last', async () => {
    const s = await setup();
    expect(prop(s.list(), 'label')).toBe('Number format');
    expect(s.options()).toEqual([
      ['', 'FACT-2026-000001 (default)'],
      ['{prefix}-{year}-{seq:04d}', 'FACT-2026-0001'],
      ['{prefix}/{year}/{seq:04d}', 'FACT/2026/0001'],
      ['{prefix}{year}{seq:04d}', 'FACT20260001'],
      ['other', 'Other format'],
    ]);
    expect(prop(s.list(), 'value')).toBe('');
    expect(s.other()).toBeNull();
  });

  it('says it in Spanish', async () => {
    const s = await setup('', {}, 'es');
    expect(prop(s.list(), 'label')).toBe('Formato del número');
    expect([s.options()[0]?.[1], s.options().at(-1)?.[1]]).toEqual(['FACT-2026-000001 (predeterminado)', 'Otro formato']);
  });

  it('a saved format of the list comes chosen; the default written out is the default one', async () => {
    expect(prop((await setup('{prefix}/{year}/{seq:04d}')).list(), 'value')).toBe('{prefix}/{year}/{seq:04d}');
    expect(prop((await setup('{prefix}-{year}-{seq:06d}')).list(), 'value')).toBe('');
  });

  it('choosing one of the list writes its format, and the default one leaves it empty', async () => {
    const s = await setup();
    await ionValue(s.list(), '{prefix}{year}{seq:04d}');
    await ionValue(s.list(), '');
    expect(s.emitted()).toEqual(['{prefix}{year}{seq:04d}', '']);
    expect(s.other()).toBeNull();
  });

  it('a saved format out of the list comes under «Other format», written in its field with the placeholders said under it', async () => {
    const s = await setup('VFT{year}-A-{seq:04d}');
    expect(prop(s.list(), 'value')).toBe('other');
    expect([prop(s.other(), 'value'), prop(s.other(), 'label'), prop(s.other(), 'name')]).toEqual(['VFT{year}-A-{seq:04d}', 'Other format', 'format']);
    expect(prop(s.other(), 'helperText')).toContain('{seq:01d}…{seq:09d}');
    expect(prop(s.other(), 'helperText')).toContain('The year and a sequence are required');
  });

  it('«Other format» opens the field with the chosen format written out to change it; what is typed is the format', async () => {
    const s = await setup();
    await ionValue(s.list(), 'other');
    expect(prop(s.other(), 'value')).toBe('{prefix}-{year}-{seq:06d}');
    await ionValue(s.other(), 'F{year}-{seq:05d}', 'ionInput');
    expect(s.emitted()).toEqual(['{prefix}-{year}-{seq:06d}', 'F{year}-{seq:05d}']);
  });

  it('«Other format» stays open while a format of the list is typed in it', async () => {
    const s = await setup('VFT{year}-{seq}');
    await ionValue(s.other(), '{prefix}/{year}/{seq:04d}', 'ionInput');
    expect(prop(s.list(), 'value')).toBe('other');
    expect(s.other()).not.toBeNull();
  });

  it('the list follows the prefix and the year; without a prefix yet, it says where it goes', async () => {
    const s = await setup();
    await s.wrapper.setProps({ prefix: 'RECT', year: 2027 });
    expect(s.options()[3]).toEqual(['{prefix}{year}{seq:04d}', 'RECT20270001']);
    await s.wrapper.setProps({ prefix: '' });
    expect(s.options()[1]).toEqual(['{prefix}-{year}-{seq:04d}', 'PREFIX-2027-0001']);
  });

  it('a new prefix puts new options in the list, the only change Ionic rereads to repaint the chosen one closed', async () => {
    const s = await setup();
    const before = s.list()?.querySelector('ion-select-option');
    await s.wrapper.setProps({ prefix: 'RECT' });
    expect(s.list()?.querySelector('ion-select-option')).not.toBe(before);
  });

  it('locked, neither the list nor the field can be changed', async () => {
    const s = await setup('VFT{year}-{seq}', { disabled: true });
    expect([prop(s.list(), 'disabled'), prop(s.other(), 'disabled')]).toEqual([true, true]);
  });

  it('a refusal is said under the list, or under the field when the format is written by hand, both with the name the window gives', async () => {
    const listed = await setup('', { errorText: 'The numbers would not fit.' });
    expect([prop(listed.list(), 'errorText'), prop(listed.list(), 'name')]).toEqual(['The numbers would not fit.', 'format']);
    expect(listed.list()?.classList.contains('ion-invalid')).toBe(true);
    const written = await setup('PRE-{seq}', { errorText: 'The format needs the year.', name: 'number_format' });
    expect([prop(written.list(), 'errorText'), prop(written.other(), 'errorText')]).toEqual([undefined, 'The format needs the year.']);
    expect([prop(written.list(), 'name'), prop(written.other(), 'name')]).toEqual(['number_format', 'number_format']);
    expect(written.other()?.classList.contains('ion-invalid')).toBe(true);
  });
});
