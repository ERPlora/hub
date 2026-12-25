import { describe, expect, it } from 'vitest';

import { figureText, joined, readValue, separated } from './figures';

describe('readValue: what a person types as a value', () => {
  const inSpanish = (text: string): unknown => readValue(text, 'es');

  it('a comma or a point is the decimal mark, and what is typed is sent as a number', () => {
    expect(['2,5', '2.5', '2,50', ' -0,75 ', '0,5', '10000'].map(inSpanish)).toEqual([2.5, 2.5, 2.5, -0.75, 0.5, 10000]);
  });

  it('reads the thousands as every amount of the Hub does', () => {
    expect(['1.000,50', '136.791,5', '1.000.000', '1 000,5', '-1.250,75'].map(inSpanish)).toEqual([1000.5, 136791.5, 1000000, 1000.5, -1250.75]);
    expect(['1,000.50', '1,000,000'].map((text) => readValue(text, 'en'))).toEqual([1000.5, 1000000]);
  });

  it('a figure that reads two ways stays as typed, never saved as one of them', () => {
    expect(['1.000', '136.791', ' 2.500 '].map(inSpanish)).toEqual(['1.000', '136.791', ' 2.500 ']);
    expect(readValue('1,000', 'en')).toBe('1,000');
  });

  it('what is no figure stays as typed, a code with a leading zero among them', () => {
    const typed = ['v 2,5', '2,', ',5', '1,2,3', '1.5.2', '02,5', '007', '', 'input.total'];
    expect(typed.map(inSpanish)).toEqual(typed);
  });

  it('a yes or a no is one', () => {
    expect(['true', 'false'].map(inSpanish)).toEqual([true, false]);
  });

  it('a figure with more digits than a number holds keeps them all', () => {
    expect(inSpanish('1234567890123456,75')).toBe('1234567890123456.75');
  });
});

describe('figureText: a value as the language writes it', () => {
  it('a figure with decimals takes the decimal mark, also kept as text and without the zeros it does not need', () => {
    expect([2.5, '2.5', '2,5', '9.750', 10000, -0.75].map((value) => figureText(value, 'es'))).toEqual(['2,5', '2,5', '2,5', '9,75', '10000', '-0,75']);
    expect([2.5, '2,5'].map((value) => figureText(value, 'en'))).toEqual(['2.5', '2.5']);
  });

  it('any other text stays as it is', () => {
    const texts = ['v 2.5', '1.5.2', '02.5', '10000', 'Ana', ''];
    expect(texts.map((text) => figureText(text, 'es'))).toEqual(texts);
  });

  it('a long figure keeps its digits', () => {
    expect(figureText('1234567890123456.75', 'es')).toBe('1234567890123456,75');
  });
});

describe('the values of «one of»', () => {
  it('are separated by commas, or by semicolons when one is typed', () => {
    expect(separated('a, b, 3')).toEqual(['a', 'b', '3']);
    expect(separated('2,5')).toEqual(['2', '5']);
    expect(separated('2,5; 3;')).toEqual(['2,5', '3']);
  });

  it('are written so that they read back the same', () => {
    expect(joined(['2', '5'])).toBe('2, 5');
    expect(joined(['2,5', '3'])).toBe('2,5; 3');
    for (const values of [['2', '5'], ['2,5', '3']]) expect(separated(joined(values))).toEqual(values);
  });
});
