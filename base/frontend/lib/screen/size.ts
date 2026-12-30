// A reading always fits in the limit: first the rows go (saying how many there are), then the words of the screen, then
// the options and long values shown, and only last the controls, saying the reading is incomplete.
import type { NumberedField, ScreenReading } from './reading';

export const MAX_READING = 16_000;
const FEW_OPTIONS = 10;
const SHORT_VALUE = 200;

const fits = (screen: ScreenReading): boolean => JSON.stringify(screen).length <= MAX_READING;

function withFewerRows(screen: ScreenReading): ScreenReading {
  const total = screen.rows_total ?? screen.rows?.length;
  let fitting = screen;
  while (!fits(fitting) && fitting.rows?.length) {
    const { rows, ...rest } = fitting;
    fitting = rows.length > 1 ? { ...rest, rows: rows.slice(0, -1), rows_total: total } : { ...rest, rows_total: total };
  }
  return fitting;
}

function withShorterText(screen: ScreenReading): ScreenReading {
  let fitting = screen;
  while (!fits(fitting) && fitting.text) {
    const { text, ...rest } = fitting;
    const kept = Math.min(text.length - 1, MAX_READING - JSON.stringify(rest).length - 20, Math.floor(text.length * 0.9));
    fitting = kept > 0 ? { ...rest, text: `…${text.slice(-kept)}` } : rest;
  }
  return fitting;
}

const shortField = (field: NumberedField): NumberedField => ({
  ...field,
  ...(field.options && field.options.length > FEW_OPTIONS ? { options: field.options.slice(0, FEW_OPTIONS) } : {}),
  ...(typeof field.value === 'string' && field.value.length > SHORT_VALUE ? { value: `${field.value.slice(0, SHORT_VALUE)}…` } : {}),
});

function withShortFields(screen: ScreenReading): ScreenReading {
  if (fits(screen)) return screen;
  return {
    ...screen,
    ...(screen.forms ? { forms: screen.forms.map((form) => ({ ...form, fields: form.fields.map(shortField) })) } : {}),
    ...(screen.fields ? { fields: screen.fields.map(shortField) } : {}),
  };
}

/** A tenth of `list` less from its end, one at least. */
const lessOf = <T>(list: T[]): T[] => list.slice(0, -Math.max(1, Math.ceil(list.length / 10)));

function withoutLastControls(screen: ScreenReading): ScreenReading | null {
  if (screen.buttons.length) return { ...screen, buttons: lessOf(screen.buttons) };
  if (screen.fields?.length) return { ...screen, fields: lessOf(screen.fields) };
  if (screen.forms?.length) return { ...screen, forms: lessOf(screen.forms) };
  return null;
}

function withFewerControls(screen: ScreenReading): ScreenReading {
  let fitting = screen;
  while (!fits(fitting)) {
    const less = withoutLastControls(fitting);
    if (!less) break;
    fitting = { ...less, incomplete: true };
  }
  return fitting;
}

export function fitted(screen: ScreenReading): ScreenReading {
  return [withFewerRows, withShorterText, withShortFields, withFewerControls].reduce((fitting, step) => step(fitting), screen);
}
