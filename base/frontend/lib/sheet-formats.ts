// A spreadsheet's number formats, for the few cells whose value alone would read wrong: a percentage (0.21 is
// «21 %»), a time of day and a duration, which Excel stores as a share of a day counted from 30/12/1899.
// `read-excel-file` gives a cell's value but not its format, so the format is read here from the workbook's own XML:
// its styles (`numFmt`, `cellXfs`) and each cell's style (`<c s>`).
import { formatTimeOfDay } from '@erplora/ui/components';

import { cellText, type SheetCell } from './files';

/** `-seconds`: the format shows the seconds too. */
export type CellFormat = 'percent' | 'time' | 'time-seconds' | 'duration' | 'duration-seconds';

/** Excel's built-in formats that are a percentage, a time or a duration; any other built-in one shows its value. */
const BUILT_IN: Readonly<Record<string, string>> = {
  9: '0%', 10: '0.00%', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 45: 'mm:ss', 46: '[h]:mm:ss',
};
/** What a format writes as it is: a quoted text, an escaped character, a padding, a fill, a colour or a currency. */
const LITERALS = /"[^"]*"|\\.|_.|\*.|\[(?!h+\])[^\]]*\]/gi;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

/** What the format `code` shows, by its first section (the one for positive numbers). */
export function formatOf(code: string): CellFormat | undefined {
  const shown = code.replace(LITERALS, '').split(';')[0];
  const seconds = /s/i.test(shown) ? '-seconds' : '';
  if (/\[h+\]/i.test(shown)) return `duration${seconds}`;
  if (shown.includes('%')) return 'percent';
  return /[hs]/i.test(shown) && !/[dy]/i.test(shown) ? `time${seconds}` : undefined;
}

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** A cell's `value` as its `format` shows it; without one of these formats, as `cellText` writes it. */
export function sheetCellText(
  { value: cell, format }: { value: SheetCell; format?: CellFormat },
  locale: string,
  words: { yes: string; no: string },
): string {
  if (format === 'percent' && typeof cell === 'number') {
    return new Intl.NumberFormat(locale, { style: 'percent', maximumSignificantDigits: 15 }).format(cell);
  }
  if (format && format !== 'percent' && (typeof cell === 'number' || cell instanceof Date)) {
    return clockText(cell instanceof Date ? (cell.getTime() - EXCEL_EPOCH) / DAY_MS : cell, format, locale);
  }
  return cellText(cell, locale, words);
}

const withSeconds = new Map<string, Intl.DateTimeFormat>();

/** A share of a day as its time or duration shows it. As the sheet does, it goes to the nearest second (a stored 9:30
 *  is a hair under it) and then cuts what the format leaves out: 8:59:45 shown without its seconds is 8:59, never 9:00. */
function clockText(days: number, format: Exclude<CellFormat, 'percent'>, locale: string): string {
  const seconds = Math.round(days * DAY_MS / 1000);
  const hours = Math.floor(seconds / 3600);
  const clock = [twoDigits(Math.floor(seconds / 60) % 60), twoDigits(seconds % 60)];
  if (format === 'duration') return `${hours}:${clock[0]}`;
  if (format === 'duration-seconds') return `${hours}:${clock.join(':')}`;
  if (format === 'time') return formatTimeOfDay(`${twoDigits(hours % 24)}:${clock[0]}`, locale);
  let formatter = withSeconds.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { timeStyle: 'medium', timeZone: 'UTC' });
    withSeconds.set(locale, formatter);
  }
  return formatter.format(Date.UTC(1970, 0, 1, 0, 0, seconds));
}

type Parts = Readonly<Record<string, Uint8Array>>;

const textOf = (part: Uint8Array | undefined): string => (part ? new TextDecoder().decode(part) : '');
const tagsOf = (xml: string, name: string): string[] => xml.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
const attrOf = (tag: string, name: string): string => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '';
const columnOf = (letters: string): number => [...letters].reduce((at, letter) => at * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** The format of each cell style of the styles `xml`, by the style's index. */
function styleFormats(xml: string): (CellFormat | undefined)[] {
  const codes = new Map(Object.entries(BUILT_IN));
  for (const tag of tagsOf(xml, 'numFmt')) codes.set(attrOf(tag, 'numFmtId'), attrOf(tag, 'formatCode').replaceAll('&quot;', '"'));
  const cellStyles = /<cellXfs\b[\s\S]*?<\/cellXfs>/.exec(xml)?.[0] ?? '';
  return tagsOf(cellStyles, 'xf').map((tag) => formatOf(codes.get(attrOf(tag, 'numFmtId')) ?? ''));
}

/** Which cells of the sheet `xml` have one of these formats, by row and column from A1 (the rest are holes). */
function cellFormats(xml: string, styles: readonly (CellFormat | undefined)[]): CellFormat[][] {
  const grid: CellFormat[][] = [];
  for (const tag of tagsOf(xml, 'c')) {
    const format = styles[Number(attrOf(tag, 's') || 0)];
    const at = format && /^([A-Z]+)(\d+)$/.exec(attrOf(tag, 'r'));
    if (at) (grid[Number(at[2]) - 1] ??= [])[columnOf(at[1])] = format;
  }
  return grid;
}

/** The formats of the cells of each sheet of the unzipped workbook `parts`, in the workbook's order of its sheets. */
export function sheetFormats(parts: Parts): CellFormat[][][] {
  const links = tagsOf(textOf(parts['xl/_rels/workbook.xml.rels']), 'Relationship');
  const partOf = (link: string | undefined): string => {
    const target = attrOf(link ?? '', 'Target');
    return textOf(parts[target.startsWith('/') ? target.slice(1) : `xl/${target}`]);
  };
  const styles = styleFormats(partOf(links.find((link) => attrOf(link, 'Type').endsWith('/styles'))));
  if (!styles.some(Boolean)) return [];
  return tagsOf(textOf(parts['xl/workbook.xml']), 'sheet').map((sheet) =>
    cellFormats(partOf(links.find((link) => attrOf(link, 'Id') === attrOf(sheet, 'r:id'))), styles),
  );
}
