// The figures of an automation, in the decimal mark of the language: «2,5» typed is the number 2.5, and 2.5 kept is read
// «2,5» in Spanish. An app may bring a figure as text («9.750», a stock). The server's twins are `number`
// (apps/flow/document.py) and `figure_text` (apps/flow/phrasing.py).
import { decimalFieldText, decimalMark, serverDecimal } from '@erplora/ui/components';

import { partsToValue } from './document';

/** A figure with decimals; one with a leading zero before its digits is a code. */
const WITH_DECIMALS = /^-?(?:0|[1-9]\d*)[.,]\d+$/;
/** The digits a number keeps exactly. */
const EXACT_DIGITS = 15;

/** Whether `value` is a figure with decimals kept as text («9.750», «2,5»). */
export const isDecimalText = (value: unknown): value is string => typeof value === 'string' && WITH_DECIMALS.test(value);

const digits = (figure: string): number => figure.replace(/\D/g, '').length;

/** What a person typed as a value: a figure is its number, with a comma or a point; «true» and «false», a yes or a no;
 *  anything else, the text. */
export function readValue(text: string): unknown {
  const typed = text.trim();
  if (!isDecimalText(typed)) return partsToValue([{ kind: 'text', text }]);
  const figure = serverDecimal(typed) ?? typed;
  return digits(figure) > EXACT_DIGITS ? figure : Number(figure);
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
