import { describe, expect, it } from 'vitest';

import { formatOf, sheetCellText, sheetFormats } from './sheet-formats';

const words = { yes: 'TRUE', no: 'FALSE' };
const spaced = (text: string) => text.replace(/\s/g, ' ');

describe('the number format of a cell', () => {
  it('tells a percentage, a time of day and a duration from what else a format shows', () => {
    expect(['0%', '0.00%', '0.0%;[Red]-0.0%'].map(formatOf)).toEqual(['percent', 'percent', 'percent']);
    expect(['hh:mm', 'h:mm AM/PM', 'h:mm:ss', 'mm:ss'].map(formatOf)).toEqual(['time', 'time', 'time', 'time']);
    expect(['[h]:mm', '[hh]:mm:ss'].map(formatOf)).toEqual(['duration', 'duration']);
    // A date, an amount, a number with a unit written in it, a text and the general one show their value.
    expect(['dd/mm/yyyy', 'dd/mm/yyyy hh:mm', '#,##0 "€"', '0.0" h"', '#,##0.00\\ [$€-C0A]', '@', 'General', ''].map(formatOf))
      .toEqual(Array(8).fill(undefined));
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

  it('the rest as the sheet shows its value', () => {
    expect(sheetCellText({ value: 1500 }, 'es', words)).toBe('1500');
    expect(sheetCellText({ value: '9:30', format: 'time' }, 'es', words)).toBe('9:30');
    expect(sheetCellText({ value: null, format: 'percent' }, 'es', words)).toBe('');
  });
});
