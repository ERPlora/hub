// The data of an automation that are a yes or a no, compared with Yes or No chosen instead of typed (WORKBOOK FLOW-F11, F25).
import type { CatalogOut } from '../operations/catalog';
import type { Operator, Step } from '../operations/document';
import type { ConditionRow } from './document';
import { isPath } from './paths';

/** What a question, the assistant or a step's own options leave as a yes or a no: no action of the catalog says it. */
const LEFT_BY_THE_ENGINE: ReadonlySet<string> = new Set(['failed', 'skipped', 'approved', 'expired', 'found']);

/** Whether the datum `path`, one an earlier step leaves, is a yes or a no: as the catalog says of its action. */
export function leavesYesNo(path: string, { steps, catalog }: { steps: readonly Step[]; catalog: CatalogOut | null }): boolean {
  const [root, id, ...rest] = path.split('.');
  if (root !== 'steps') return false;
  const datum = rest.join('.');
  const step = steps.find((one) => one.id === id);
  const action = step && 'operation' in step ? catalog?.actions.find((one) => one.name === step.operation) : undefined;
  return action?.outputs.includes(datum) ? !!action.yes_no?.includes(datum) : LEFT_BY_THE_ENGINE.has(datum);
}

/** How a person writes a yes or a no in the languages of the Hub, and as the code writes it (the server's twin is
 *  `_YES_OR_NO`, apps/flow/document.py). */
const WRITTEN: Readonly<Record<string, boolean>> = { yes: true, sí: true, si: true, true: true, no: false, false: false };

/** `value`, saved for a datum of yes or no, as one: «Sí», typed before it was chosen, is a yes; `undefined` if it is neither. */
function readYesNo(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : WRITTEN[String(value).trim().toLowerCase()];
}

const each = (value: unknown): unknown[] => (Array.isArray(value) ? value : [value]);

/** `value` as comparison `op` keeps it for a datum of yes or no: several for «one of», else one, which starts at Yes. */
export function asYesNo(op: Operator, value: unknown): boolean | boolean[] {
  const read = each(value).map(readYesNo).filter((one) => one !== undefined);
  return op === 'in' ? read : (read[0] ?? true);
}

/** `value` of a row that moves to a datum of another kind: a yes or a no goes, anything else stays. */
export function withoutYesNo(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((one) => typeof one !== 'boolean');
  return typeof value === 'boolean' ? '' : value;
}

/** What the list of Yes and No of `row` has chosen, by the values of its options. */
export function chosenYesNo({ op, value }: ConditionRow): string | string[] {
  const read = each(value).map((one) => String(readYesNo(one) ?? ''));
  return op === 'in' ? read.filter(Boolean) : read[0];
}

/** The comparisons whose value is a Yes or a No of its datum. */
const COMPARED: ReadonlySet<Operator> = new Set(['eq', 'neq', 'in']);

/** Whether the value of `row`, whose datum is one of yes or no, is chosen as Yes or No and not another datum. */
export const chosenAsYesNo = ({ op, value }: ConditionRow): boolean => COMPARED.has(op) && !isPath(value);
