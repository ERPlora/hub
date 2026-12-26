import { describe, expect, it } from 'vitest';

import { cellText, formatOf, sheetCellText, sheetFormats } from './sheet-formats';

const words = { yes: 'TRUE', no: 'FALSE' };
const spaced = (text: string) => text.replace(/\s/g, ' ');

describe('the number format of a cell', () => {
  it('tells a percentage, a time of day and a duration from what else a format shows', () => {
    expect(['0%', '0.00%', '0.0%;[Red]-0.0%'].map(formatOf)).toEqual(['percent', 'percent', 'percent']);
    expect(['hh:mm', 'h:mm AM/PM'].map(formatOf)).toEqual(['time', 'time']);
    expect(['[h]:mm', '[hh]:mm'].map(formatOf)).toEqual(['duration', 'duration']);
    // A date, an amount, a number with a unit written in it, a text and the general one show their value.
    expect(['dd/mm/yyyy', 'dd/mm/yyyy hh:mm', '#,##0 "€"', '0.0" h"', '#,##0.00\\ [$€-C0A]', '@', 'General', ''].map(formatOf))
      .toEqual(Array(8).fill(undefined));
  });

  it('tells a date with its time that shows its seconds; one that does not shows its value', () => {
    expect(['dd/mm/yyyy h:mm:ss', 'yyyy-mm-dd hh:mm:ss', 'd/m/yy h:mm:ss AM/PM'].map(formatOf))
      .toEqual(['date-seconds', 'date-seconds', 'date-seconds']);
    expect(['dd/mm/yyyy h:mm', 'dd/mm/yyyy', 'd "de" mmmm "de" yyyy'].map(formatOf)).toEqual([undefined, undefined, undefined]);
  });

  it('tells a time and a duration that show their seconds', () => {
    expect(['h:mm:ss', 'hh:mm:ss AM/PM', 'mm:ss'].map(formatOf)).toEqual(['time-seconds', 'time-seconds', 'time-seconds']);
    expect(['[h]:mm:ss', '[hh]:mm:ss'].map(formatOf)).toEqual(['duration-seconds', 'duration-seconds']);
  });
});

describe('the formats of a workbook', () => {
  const xml = (text: string) => new TextEncoder().encode(text);
  const type = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const workbook = (rows: string) => ({
    'xl/_rels/workbook.xml.rels': xml(
      `<Relationships><Relationship Id="rId1" Type="${type}/worksheet" Target="/xl/worksheets/hoja.xml"/><Relationship Id="rId2" Type="${type}/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/workbook.xml': xml('<workbook><sheets><sheet name="Comisiones" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    'xl/styles.xml': xml(
      '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="&quot;Comisión &quot;0%"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>',
    ),
    'xl/worksheets/hoja.xml': xml(`<worksheet><sheetData>${rows}</sheetData></worksheet>`),
  });

  it('reads each cell’s format from the workbook’s XML, with the escapes XML writes in a code', () => {
    const parts = workbook('<row r="1"><c r="A1"><v>1</v></c><c r="B1" s="1"><v>0.1</v></c></row>');
    expect(sheetFormats(parts)).toEqual([[[undefined, 'percent']]]);
  });

  it('places a cell past the ninth row and the twenty-sixth column where the sheet has it', () => {
    const [grid] = sheetFormats(workbook('<row r="12"><c r="AB12" s="1"><v>0.21</v></c></row>'));
    expect(grid).toHaveLength(12);
    expect(grid[11]?.[27]).toBe('percent');
  });
});

describe('a cell of a spreadsheet, with its format', () => {
  it('a percentage with its «%», in the person’s language', () => {
    expect(spaced(sheetCellText({ value: 0.21, format: 'percent' }, 'es', words))).toBe('21 %');
    expect(sheetCellText({ value: 0.1, format: 'percent' }, 'en', words)).toBe('10%');
    expect(spaced(sheetCellText({ value: 0.125, format: 'percent' }, 'es', words))).toBe('12,5 %');
  });

  it('a time as a time of day, whether the sheet’s reader gave a date (counted from 30/12/1899) or a number', () => {
    expect(sheetCellText({ value: new Date('1899-12-30T09:30:00Z'), format: 'time' }, 'es', words)).toBe('9:30');
    expect(spaced(sheetCellText({ value: new Date('1899-12-30T21:05:00Z'), format: 'time' }, 'en', words))).toBe('9:05 PM');
    expect(sheetCellText({ value: 0.395833333, format: 'time' }, 'es', words)).toBe('9:30');
    // A whole date shown by its time alone.
    expect(sheetCellText({ value: new Date('2026-11-03T18:45:00Z'), format: 'time' }, 'es', words)).toBe('18:45');
  });

  it('a duration as its hours and minutes, past 24 hours too', () => {
    expect(sheetCellText({ value: new Date('1899-12-31T01:30:00Z'), format: 'duration' }, 'es', words)).toBe('25:30');
    expect(sheetCellText({ value: 0.3125, format: 'duration' }, 'en', words)).toBe('7:30');
  });

  it('a time or a duration that shows its seconds keeps them, as the sheet shows them', () => {
    expect(sheetCellText({ value: new Date('1899-12-30T08:59:45Z'), format: 'time-seconds' }, 'es', words)).toBe('8:59:45');
    expect(sheetCellText({ value: 23 / 24 + 59 / 1440 + 40 / 86400, format: 'time-seconds' }, 'es', words)).toBe('23:59:40');
    expect(spaced(sheetCellText({ value: new Date('1899-12-30T17:30:20Z'), format: 'time-seconds' }, 'en', words))).toBe('5:30:20 PM');
    expect(sheetCellText({ value: 8 / 24 + 30 / 1440 + 35 / 86400, format: 'duration-seconds' }, 'es', words)).toBe('8:30:35');
    expect(sheetCellText({ value: new Date('1899-12-31T14:59:30Z'), format: 'duration-seconds' }, 'es', words)).toBe('38:59:30');
    // A whole date shown by its time alone, with its seconds.
    expect(sheetCellText({ value: new Date('2026-11-03T18:45:30Z'), format: 'time-seconds' }, 'es', words)).toBe('18:45:30');
  });

  it('a date with its time that shows its seconds keeps them, in the person’s language', () => {
    expect(sheetCellText({ value: new Date('2026-12-25T08:59:45Z'), format: 'date-seconds' }, 'es', words)).toBe('25/12/2026, 8:59:45');
    expect(spaced(sheetCellText({ value: new Date('2026-12-25T20:05:09Z'), format: 'date-seconds' }, 'en', words)))
      .toBe('12/25/2026, 8:05:09 PM');
    // Midnight still shows its time, as the format asks; a stored second a hair under is still that second.
    expect(sheetCellText({ value: new Date('2026-12-25T00:00:00Z'), format: 'date-seconds' }, 'es', words)).toBe('25/12/2026, 0:00:00');
    expect(sheetCellText({ value: new Date(Date.UTC(2026, 11, 25, 8, 59, 44, 999)), format: 'date-seconds' }, 'es', words))
      .toBe('25/12/2026, 8:59:45');
  });

  it('a date with its time that does not show its seconds cuts them, as the sheet does', () => {
    expect(sheetCellText({ value: new Date('2026-12-25T23:59:40Z') }, 'es', words)).toBe('25/12/2026, 23:59');
  });

  it('a time or a duration without its seconds cuts them, as the sheet does, and never rounds up the minute', () => {
    expect(sheetCellText({ value: new Date('1899-12-30T08:59:45Z'), format: 'time' }, 'es', words)).toBe('8:59');
    expect(sheetCellText({ value: 23 / 24 + 59 / 1440 + 40 / 86400, format: 'time' }, 'es', words)).toBe('23:59');
    expect(sheetCellText({ value: 8 / 24 + 30 / 1440 + 35 / 86400, format: 'duration' }, 'es', words)).toBe('8:30');
    // A share of a day that a hair misses its whole minute, as a sheet stores 9:30, is still 9:30.
    expect(sheetCellText({ value: 0.395833333, format: 'duration' }, 'es', words)).toBe('9:30');
  });

  it('the rest as the sheet shows its value', () => {
    expect(sheetCellText({ value: 1500 }, 'es', words)).toBe('1500');
    expect(sheetCellText({ value: '9:30', format: 'time' }, 'es', words)).toBe('9:30');
    expect(sheetCellText({ value: null, format: 'percent' }, 'es', words)).toBe('');
  });
});

describe('a cell of a spreadsheet', () => {
  const words = { yes: 'TRUE', no: 'FALSE' };

  it('reads as the sheet shows it: a number in the person’s language, never grouped (a postcode stays 28001)', () => {
    expect(cellText(1.2, 'es', words)).toBe('1,2');
    expect(cellText(1.2, 'en', words)).toBe('1.2');
    expect(cellText(28001, 'es', words)).toBe('28001');
    // The float a sheet stores for 0.1 + 0.2 reads as Excel shows it.
    expect(cellText(0.1 + 0.2, 'en', words)).toBe('0.3');
  });

  it('a date as a day (in UTC, as the sheet stores it), with its time only when it has one', () => {
    expect(cellText(new Date('2026-11-03T00:00:00Z'), 'es', words)).toBe('03/11/2026');
    expect(cellText(new Date('2026-11-03T00:00:00Z'), 'en', words)).toBe('11/03/2026');
    expect(cellText(new Date('2026-11-03T21:30:00Z'), 'es', words)).toBe('03/11/2026, 21:30');
  });

  it('writes the time of a date as the language does, as every other time of the Hub (hub#3048)', () => {
    expect(cellText(new Date('2026-11-03T21:30:00Z'), 'en', words).replace(/\s/g, ' ')).toBe('11/03/2026, 9:30 PM');
    expect(cellText(new Date('2026-11-03T09:05:00Z'), 'es', words)).toBe('03/11/2026, 9:05');
  });

  it('a yes/no in the person’s words, a text as it is (never markup) and an empty cell as nothing', () => {
    expect(cellText(true, 'es', { yes: 'VERDADERO', no: 'FALSO' })).toBe('VERDADERO');
    expect(cellText(false, 'en', words)).toBe('FALSE');
    expect(cellText('<b>Café</b>', 'es', words)).toBe('<b>Café</b>');
    expect(cellText(null, 'es', words)).toBe('');
  });
});
