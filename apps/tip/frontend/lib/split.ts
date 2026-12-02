// What the Distribution screen says of a rule and of a person's day, and the rule's window as a draft: figures as the
// page writes decimals («0,5» in Spanish), sent back with a decimal point; the server judges what was written.
import { decimalMark } from '@erplora/ui/components';

import { formatPercent } from '../../../sale/frontend/lib/format';
import type { RuleIn, RuleOut, SplitBy, TipOutBase } from '../operations/split';

type Translate = (key: string, named?: Record<string, unknown>) => string;

export interface PoolLine {
  roleId: string;
  points: string;
}

export interface TipOutLine {
  fromRoleId: string;
  toRoleId: string;
  percent: string;
  base: TipOutBase;
}

export interface RuleDraft {
  name: string;
  splitBy: SplitBy;
  roles: PoolLine[];
  tipOuts: TipOutLine[];
}

export interface RoleOption {
  id: string;
  name: string;
}

const typed = (figure: string, locale: string): string => String(Number(figure)).replace('.', decimalMark(locale));
const sent = (typedFigure: string): string => typedFigure.trim().replace(',', '.');

/** «Kitchen 0,5 · Waiter 1»: the roles of the pool with their points; a dash without a pool. */
export function poolText(rule: RuleOut, locale: string): string {
  if (!rule.roles.length) return '—';
  return rule.roles.map((line) => `${line.role_name} ${typed(line.points, locale)}`).join(' · ');
}

/** «Waiter → Kitchen: 2.5% of sales», a sentence per tip-out of the rule. */
export function tipOutTexts(rule: RuleOut, t: Translate, locale: string): string[] {
  return rule.tip_outs.map((line) =>
    t(`tip.split.rules.tipOut.${line.base}`, {
      from: line.from_role_name,
      to: line.to_role_name,
      percent: formatPercent(line.percent, locale),
    }),
  );
}

/** The seconds clocked that day as hours with at most one decimal («7,5 h»); a dash without a working day. */
export function hoursText(seconds: number | null, locale: string): string {
  if (seconds === null) return '—';
  return new Intl.NumberFormat(locale, { style: 'unit', unit: 'hour', maximumFractionDigits: 1 }).format(seconds / 3600);
}

/** The roles a line can take: the active ones and those the rule already has (a retired one stays nameable), by name. */
export function roleOptions(active: readonly RoleOption[], rule: RuleOut | null): RoleOption[] {
  const byId = new Map(active.map((role) => [role.id, role]));
  for (const line of rule?.roles ?? []) byId.set(line.role_id, byId.get(line.role_id) ?? { id: line.role_id, name: line.role_name });
  for (const line of rule?.tip_outs ?? []) {
    byId.set(line.from_role_id, byId.get(line.from_role_id) ?? { id: line.from_role_id, name: line.from_role_name });
    byId.set(line.to_role_id, byId.get(line.to_role_id) ?? { id: line.to_role_id, name: line.to_role_name });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export const newPoolLine = (): PoolLine => ({ roleId: '', points: '1' });
export const newTipOutLine = (): TipOutLine => ({ fromRoleId: '', toRoleId: '', percent: '', base: 'sales' });

/** The window of `rule`, or of a new one: by clocked hours, with one role of the pool at one point. */
export function ruleDraft(rule: RuleOut | null, locale: string): RuleDraft {
  if (!rule) return { name: '', splitBy: 'hours', roles: [newPoolLine()], tipOuts: [] };
  return {
    name: rule.name,
    splitBy: rule.split_by,
    roles: rule.roles.map((line) => ({ roleId: line.role_id, points: typed(line.points, locale) })),
    tipOuts: rule.tip_outs.map((line) => ({
      fromRoleId: line.from_role_id,
      toRoleId: line.to_role_id,
      percent: typed(line.percent, locale),
      base: line.base,
    })),
  };
}

/** The rule as `tip.rule.create` takes it (and `tip.rule.update`, with its id): its whole lists. */
export function ruleInput(draft: RuleDraft): RuleIn {
  return {
    name: draft.name,
    split_by: draft.splitBy,
    roles: draft.roles.map((line) => ({ role_id: line.roleId || null, points: sent(line.points) })),
    tip_outs: draft.tipOuts.map((line) => ({
      from_role_id: line.fromRoleId || null,
      to_role_id: line.toRoleId || null,
      percent: sent(line.percent),
      base: line.base,
    })),
  };
}

/** The server's reason for `field` of a line of `list`; for a role, also the whole line's (a role not said). */
export function lineError(
  errors: Readonly<Record<string, string>>,
  list: 'roles' | 'tip_outs',
  index: number,
  field: string,
): string | undefined {
  return errors[`${list}.${index}.${field}`] ?? (field.endsWith('role_id') ? errors[`${list}.${index}`] : undefined);
}
