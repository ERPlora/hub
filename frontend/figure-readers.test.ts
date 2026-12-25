// @vitest-environment node
// A figure that is not money is read in one place: `DecimalInput` and its readers in `@erplora/ui`. A field whose figure
// can be large (a surface, a stock, an ordered quantity) has `thousands`: «1.250» in Spanish, which reads two ways, says
// so instead of being saved as 1.25. A new decimal field chooses: `whole`, `thousands`, or a line in ALWAYS_SMALL.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SOURCES } from './__tests__/form-modal-field-names';

/** Why a single mark is always the decimal one in the decimal fields of a file. */
const ALWAYS_SMALL: Record<string, string> = {
  'apps/demo/frontend/pages/ItemDetailPage.vue': 'the sample app’s own quantity',
  'apps/expense/frontend/components/ExpenseForm.vue': 'a withholding percent',
  'apps/expense/frontend/components/ExpenseVatLine.vue': 'a tax percent',
  'apps/kitchen/frontend/components/TicketFormModal.vue': 'the portions of a dish',
  'apps/sales_order/frontend/components/DeliverModal.vue': 'kilos off a scale, which writes a kilo and a quarter «1.250»',
  'apps/sales_order/frontend/components/OrderLines.vue': 'a discount percent',
  'apps/staff/frontend/components/MemberFormModal.vue': 'a commission percent',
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

const DECIMAL_FIELD = /<DecimalInput\b([^]*?)\/>/g;
const CHOSEN = /(?:^|\s):?(?:whole|thousands)(?=[\s=]|$)/;
const COMMA_TO_POINT = /\.replace(?:All)?\((?:','|\/,\/g?), ?'\.'\)/;

/** Whether `source` has a decimal field that does not say if its figure can be large. */
const undecided = (source: string): boolean => [...source.matchAll(DECIMAL_FIELD)].some(([, attributes]) => !CHOSEN.test(attributes));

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

  it('is read by the readers of `@erplora/ui`, never by turning a comma into a point', () => {
    expect(filesWhere([...SOURCES, ...SCRIPTS], (source) => COMMA_TO_POINT.test(source))).toEqual(Object.keys(OWN_READERS).sort());
  });

  it('the checks see what they look for', () => {
    expect(['<DecimalInput testid="km" />', '<DecimalInput\n  whole\n  testid="places"\n/>', '<DecimalInput thousands />', '<DecimalInput label="whole price" />'].map(undecided)).toEqual([true, false, false, true]);
    expect(["text.replace(',', '.')", "text.replace(/,/g, '.')", "text.replace('.', ',')"].map((source) => COMMA_TO_POINT.test(source))).toEqual([true, true, false]);
  });
});
