// The usual formats a document number is chosen from. All carry the year and the prefix: a series starts again at 1
// every year, and TICKET, FACT and RECT would give the same numbers without their prefix. Empty is the server's default.
export const DEFAULT_NUMBER_FORMAT = '{prefix}-{year}-{seq:06d}';

export const NUMBER_FORMATS: readonly string[] = ['', '{prefix}-{year}-{seq:04d}', '{prefix}/{year}/{seq:04d}', '{prefix}{year}{seq:04d}'];

const SEQUENCE = /\{seq(?::0([1-9])d)?\}/g;

/** What fills the placeholders of a format besides the sequence. */
interface Numbering {
  prefix: string;
  /** Only a format typed by hand writes the code of its series. */
  code?: string;
  year: number;
}

/** The first number `format` gives (empty = the default), written as the server writes it: the width is a minimum. */
export function firstNumber(format: string, { prefix, code = '', year }: Numbering): string {
  return (format || DEFAULT_NUMBER_FORMAT)
    .replace(SEQUENCE, (_, width?: string) => '1'.padStart(Number(width ?? 1), '0'))
    .replaceAll('{year}', String(year))
    .replaceAll('{code}', code)
    .replaceAll('{prefix}', prefix);
}

/** The entry of the list a saved format is (the default written out is the empty one), or null when it is not listed. */
export function listedFormat(format: string): string | null {
  const listed = format === DEFAULT_NUMBER_FORMAT ? '' : format;
  return NUMBER_FORMATS.includes(listed) ? listed : null;
}
