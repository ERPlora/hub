// @vitest-environment node
// A figure that is not money is read in one place: `DecimalInput` and its readers in `@erplora/ui`. A field whose figure
// can be large (a surface, a stock, an ordered quantity) has `thousands`: «1.250» in Spanish, which reads two ways, says
// so instead of being saved as 1.25. A new decimal field chooses: `whole`, `thousands`, or a line in ALWAYS_SMALL. A
// `whole` field is sent with `serverWhole`, which reads its thousands, or with the rules of its operation's model
// (`rules.value.sent`), which read it with `serverWhole`: by hand, «1.000» reaches the server and is saved as 1. A box that is no `DecimalInput` (the value of a condition or of a datum of Automations, which can also be a text)
// reads its figure with `readFigure`, and a whole one with `serverWhole`; the reader of a single mark, `serverDecimal`,
// only reads a figure that is always small.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { serverWhole } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { readValue, readWhole } from '../apps/flow/frontend/lib/figures';

import { SOURCES } from './__tests__/form-modal-field-names';

/** Why a single mark is always the decimal one in the decimal fields of a file. */
const ALWAYS_SMALL: Record<string, string> = {
  'apps/demo/frontend/pages/ItemDetailPage.vue': 'the sample app’s own quantity',
  'apps/expense/frontend/components/ExpenseForm.vue': 'a withholding percent',
  'apps/expense/frontend/components/ExpenseVatLine.vue': 'a tax percent',
  'apps/kitchen/frontend/components/TicketFormModal.vue': 'the portions of a dish',
  'apps/sales_order/frontend/components/DeliverModal.vue': 'kilos off a scale, which writes a kilo and a quarter «1.250»',
  'apps/sales_order/frontend/components/OrderLines.vue': 'a discount percent',
  'apps/staff/frontend/components/MemberPayFields.vue': 'a commission percent',
  'apps/tax/frontend/components/RuleCreateModal.vue': 'a tax percent',
};

/** What each file that turns a comma into a point by hand reads. None is a figure that can be large. */
const OWN_READERS: Record<string, string> = {
  'apps/invoice/frontend/components/lines.ts': 'a tax percent',
  'apps/invoice/frontend/lib/sheetFigures.ts': 'a tax percent',
  'apps/invoice/frontend/lib/sheetProposals.ts': 'numbers of the assistant, whose point is always the decimal mark',
  'apps/pricing/frontend/lib/format.ts': 'a discount percent',
  'apps/sale/frontend/lib/format.ts': 'an amount off the till’s keypad, which has no thousands',
  'apps/sales_order/frontend/composables/useOrderDraft.ts': 'a discount percent',
  'apps/sales_order/frontend/lib/totals.ts': 'kilos off a scale',
  'apps/service/frontend/lib/format.ts': 'a tax percent',
  'apps/staff/frontend/lib/format.ts': 'an hourly rate, an amount',
  'apps/tip/frontend/lib/split.ts': 'points and percents of a share-out',
};

/** What each file that reads a figure with `serverDecimal`, whose single mark is always the decimal one, reads. */
const SINGLE_MARK: Record<string, string> = {
  'apps/attendance/frontend/pages/SettingsPage.vue': 'a coordinate',
  'apps/demo/frontend/pages/ItemDetailPage.vue': 'the sample app’s own quantity',
  'apps/expense/frontend/lib/expenseDraft.ts': 'a tax and a withholding percent',
  'apps/flow/frontend/lib/figures.ts': 'a decimal the server or an app keeps as text («9.750»), to show it; never what a person typed',
  'apps/kitchen/frontend/components/TicketFormModal.vue': 'the portions of a dish',
  'apps/staff/frontend/lib/memberForm.ts': 'a commission percent',
  'apps/tax/frontend/components/RuleCreateModal.vue': 'a tax percent',
};

/** The parts whose whole field hands its text on, and the windows that send it. */
const HANDED_ON: Record<string, string[]> = {
  'apps/reservation/frontend/components/PartyField.vue': [
    'apps/reservation/frontend/components/ReservationFormModal.vue',
    'apps/reservation/frontend/components/WaitlistFormModal.vue',
  ],
  'apps/sale/frontend/components/backoffice/PositionField.vue': [
    'apps/sale/frontend/components/backoffice/DepartmentFormModal.vue',
    'apps/sale/frontend/components/backoffice/QuickNoteFormModal.vue',
  ],
  'apps/sale/frontend/components/backoffice/SettingsField.vue': ['apps/sale/frontend/components/backoffice/SettingsForm.vue'],
};

const DECIMAL_FIELD = /<DecimalInput\b([^]*?)\/>/g;
const CHOSEN = /(?:^|\s):?(?:whole|thousands)(?=[\s=]|$)/;
const WHOLE = /(?:^|\s):?whole(?=[\s=]|$)/;
/** A text read into a number by hand; a choice's value (`$event.detail.value`) is no figure typed. */
const BY_HAND = /\b(?:Number|parseInt|parseFloat)\((?!\$event\.detail\.value\))|\/\^-?\\d\+\$\/\.test\(/;
const SENT_WHOLE = /\bserverWhole\(|\brules\.value\.sent\(/;
const SINGLE_MARK_READ = /\bserverDecimal\(/;
const COMMA_TO_POINT = /\.replace(?:All)?\((?:','|\/,\/g?), ?'\.'\)/;

/** Whether `source` has a decimal field that does not say if its figure can be large. */
const undecided = (source: string): boolean => [...source.matchAll(DECIMAL_FIELD)].some(([, attributes]) => !CHOSEN.test(attributes));

/** Whether `source` has a whole-number field. */
const hasWhole = (source: string): boolean => [...source.matchAll(DECIMAL_FIELD)].some(([, attributes]) => WHOLE.test(attributes));

/** Whether `source`, which has a whole field, sends it by hand: read into a number its own way, or never through
 *  `serverWhole`. */
const wholeByHand = (source: string): boolean => BY_HAND.test(source) || !SENT_WHOLE.test(source);

const HUB = join(import.meta.dirname, '..');
const SCRIPTS = ['base', ...readdirSync(join(HUB, 'apps')).map((app) => join('apps', app))]
  .map((root) => join(root, 'frontend'))
  .filter((folder) => existsSync(join(HUB, folder)))
  .flatMap((folder) => readdirSync(join(HUB, folder), { recursive: true, encoding: 'utf8' }).map((file) => join(folder, file)))
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .map((file): [string, string] => [file, readFileSync(join(HUB, file), 'utf8')]);

const filesWhere = (sources: Iterable<[string, string]>, holds: (source: string) => boolean): string[] =>
  [...sources].filter(([, source]) => holds(source)).map(([file]) => file).sort();

describe('a figure that is not money', () => {
  it('is typed in a field that says whether it can be large', () => {
    expect(filesWhere(SOURCES, undecided)).toEqual(Object.keys(ALWAYS_SMALL).sort());
  });

  it('in a whole-number field, is sent with `serverWhole`, which reads «1.000» in Spanish as a thousand', () => {
    expect([serverWhole('1.000', 'es'), serverWhole('2.500', 'es'), serverWhole('1,000', 'en'), serverWhole('1,5', 'es')]).toEqual([1000, 2500, 1000, '1,5']);
    const wholes = new Map([...SOURCES].filter(([, source]) => hasWhole(source)));
    expect(filesWhere([...wholes].filter(([file]) => !(file in HANDED_ON)), wholeByHand)).toEqual([]);
    expect(Object.keys(HANDED_ON).filter((part) => !wholes.has(part))).toEqual([]);
    expect(Object.values(HANDED_ON).flat().filter((window) => !SENT_WHOLE.test(SOURCES.get(window) ?? ''))).toEqual([]);
  });

  it('typed in a box that can also hold a text, is read with its thousands, and one that reads two ways stays as typed', () => {
    expect(['1.000,50', '2,5', '1.000', '136.791'].map((text) => readValue(text, 'es'))).toEqual([1000.5, 2.5, '1.000', '136.791']);
    expect(['1.000', '2.500', '12', '1,5'].map((text) => readWhole(text, 'es'))).toEqual([1000, 2500, 12, 1.5]);
    expect(filesWhere([...SOURCES, ...SCRIPTS], (source) => SINGLE_MARK_READ.test(source))).toEqual(Object.keys(SINGLE_MARK).sort());
  });

  it('is read by the readers of `@erplora/ui`, never by turning a comma into a point', () => {
    expect(filesWhere([...SOURCES, ...SCRIPTS], (source) => COMMA_TO_POINT.test(source))).toEqual(Object.keys(OWN_READERS).sort());
  });

  it('the checks see what they look for', () => {
    expect(['<DecimalInput testid="km" />', '<DecimalInput\n  whole\n  testid="places"\n/>', '<DecimalInput thousands />', '<DecimalInput label="whole price" />'].map(undecided)).toEqual([true, false, false, true]);
    expect(["text.replace(',', '.')", "text.replace(/,/g, '.')", "text.replace('.', ',')"].map((source) => COMMA_TO_POINT.test(source))).toEqual([true, true, false]);
    expect(['<DecimalInput whole />', '<DecimalInput :whole="true" />', '<DecimalInput thousands />', '<DecimalInput label="whole" />'].map(hasWhole)).toEqual([true, true, false, false]);
    const sent = ['serverWhole($event)', 'Number(rate.value)', 'parseInt(text, 10)', 'parseFloat(text)', '/^\\d+$/.test(rate.value)', 'Number($event.detail.value)'];
    expect(sent.map((source) => wholeByHand(`${source}; serverWhole(x)`))).toEqual([false, true, true, true, true, false]);
    expect(['hours: $event', "import { serverWhole } from '@erplora/ui/components'"].map(wholeByHand)).toEqual([true, true]);
    expect(['serverDecimal(text)', "import { serverDecimal } from '@erplora/ui/components'", 'readFigure(text, locale)'].map((source) => SINGLE_MARK_READ.test(source))).toEqual([true, false, false]);
  });
});
