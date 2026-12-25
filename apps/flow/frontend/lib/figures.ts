// The figures of an automation, in the decimal mark of the language: «2,5» typed is the number 2.5, and 2.5 kept is read
// «2,5» in Spanish. What is typed is read as every amount of the Hub, thousands included («1.000,50»); «1.000», which
// reads two ways in Spanish, stays as typed and is never saved (`refuseTwoWays`). An app may bring a figure as text
// («9.750», a stock). The server's twins are `number` (apps/flow/document.py) and `figure_text` (apps/flow/phrasing.py).
import { decimalFieldText, decimalMark, readFigure, serverDecimal, serverWhole } from '@erplora/ui/components';

import { partsToValue } from './document';

/** A figure with decimals; one with a leading zero before its digits is a code. */
const WITH_DECIMALS = /^-?(?:0|[1-9]\d*)[.,]\d+$/;
/** A figure typed with its marks: digits first and last, commas, points or spaces among them. */
const MARKED = /^-?\d[\d\s]*[.,][\d.,\s]*\d$/;
const CODE = /^-?0\d/;
/** The digits a number keeps exactly. */
const EXACT_DIGITS = 15;

/** Whether `value` is a figure with decimals kept as text («9.750», «2,5»). */
export const isDecimalText = (value: unknown): value is string => typeof value === 'string' && WITH_DECIMALS.test(value);

const digits = (figure: string): number => figure.replace(/\D/g, '').length;

/** What a person typed as a value, in `locale`: a figure is its number, with its thousands and a comma or a point;
 *  «true» and «false», a yes or a no; anything else, a figure that reads two ways among them, the text. */
export function readValue(text: string, locale: string): unknown {
  const typed = text.trim();
  const read = MARKED.test(typed) && !CODE.test(typed) ? readFigure(typed, locale) : null;
  if (read?.ok && read.value !== null) return digits(read.value) > EXACT_DIGITS ? read.value : Number(read.value);
  // Read as a number, «1.000» would be 1.
  return read?.ok === false && read.reason === 'two_ways' ? text : partsToValue([{ kind: 'text', text }]);
}

/** What a person typed where a whole number goes, in `locale`: read as every whole-number field of the Hub reads it, so
 *  «1.000» is a thousand; what is no whole number, as `readValue` reads it. */
export function readWhole(text: string, locale: string): unknown {
  const read = serverWhole(text, locale);
  return typeof read === 'number' ? read : readValue(text, locale);
}

/** A value as a person reads it: a figure with decimals in the mark of `locale`, anything else as it is. */
export function figureText(value: unknown, locale: string): string {
  if (typeof value === 'number') return decimalFieldText(value, locale);
  if (!isDecimalText(value)) return String(value);
  const figure = serverDecimal(value) ?? value;
  return digits(figure) > EXACT_DIGITS ? figure.replace('.', decimalMark(locale)) : decimalFieldText(figure, locale);
}

/** The values typed for «one of»: separated by commas, or by semicolons when there is one, so that «2,5; 3» are two. */
export function separated(text: string): string[] {
  return text.split(text.includes(';') ? ';' : ',').map((part) => part.trim()).filter(Boolean);
}

/** Several values written one after another, as `separated` reads them back. */
export const joined = (texts: readonly string[]): string => texts.join(texts.some((text) => text.includes(',')) ? '; ' : ', ');
