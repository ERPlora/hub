// What System › «Usage and plan» says from the figures (BASE-F40): the line at the top, which tells whoever runs the
// business whether to upgrade, and the rows of what the plan includes, the fullest first. The same reading paints both,
// so a bar's colour never says something the line does not.
//
// - Red, «You have to upgrade»: files full, the assistant's messages spent this month, or a capacity that fell short in 7
//   days when a bigger plan would give more. Amber, «You should upgrade»: files or those messages from 80 %.
// - People, devices and apps at their limit say «Full» on their row and never change the colour: a Free business with its
//   one device in use is fine, and that alarm would never go away.
// - Capacity never goes by its percentage, only by the times it fell short: with a limit of 1 the first operation is its
//   100 %. On a plan with all the service gives there is nothing to upgrade to, so falling short is no motive and no red,
//   but neither is it green: a neutral line says so, unless a real motive wins it.
// - What the plan does not include, could not be read or was not measured yet is no motive.
// - Green only when everything that applies was read: with no motive, while the assistant answers the line says it is
//   checking, and when it could not be read it says not everything could be checked, never that the plan is enough (30 of
//   30 messages with the assistant down would read green). A motive is still true without it: it is said. What the plan
//   does not include is nothing to check, and a figure not measured yet does not hold the green: a business on its first
//   day has no files measured.
//
// The bell's row tells the same from the server, without what waits on erplora.com (`base.queries._plan_motives`).
import type { AssistantUsageOut, PlanUsageOut } from '../../../frontend/generated/operation-types/base';

/** From here on what a plan includes is close to its limit: the server's `base.queries.NEAR_PERCENT`. */
export const NEAR_PERCENT = 80;

/** The assistant's messages, which the screen asks apart because they wait on erplora.com: null until they answer. */
export type AssistantRead = AssistantUsageOut | null | 'failed';

export type VerdictTone = 'danger' | 'warning' | 'success' | 'neutral';
type MotiveTone = 'danger' | 'warning';
type RowTone = MotiveTone | 'success';

export interface Motive {
  key: string;
  kind: 'files' | 'assistant' | 'capacity';
  tone: MotiveTone;
  /** How full, to tell apart motives of the same gravity. */
  fullness: number;
}

export type FullThing = 'people' | 'devices' | 'apps';

export interface UsageVerdict {
  tone: VerdictTone;
  /** The most serious reason to upgrade and, among equals, the fullest. */
  motive: Motive | null;
  /** What is at its limit and never changes the colour. */
  full: FullThing[];
  /**
   * Why the line is neutral, with no motive: something is still answering, something could not be read, or capacity fell
   * short with nothing bigger to upgrade to. Never green then.
   */
  neutral: 'checking' | 'incomplete' | 'capacity' | null;
}

export type RowState = 'measured' | 'noLimit' | 'notIncluded' | 'notMeasured' | 'unavailable' | 'loading' | 'plain';

export interface UsageRow {
  id: string;
  kind: 'files' | 'apps' | 'people' | 'devices' | 'assistant' | 'capacity';
  used: number | null;
  limit: number | null;
  /** How full; null: no bar. */
  percent: number | null;
  tone: RowTone;
  pill: 'near' | 'full' | null;
  state: RowState;
}

/** How the assistant's monthly messages stand; null: nothing to say of them. */
function messagesTone(used: number, limit: number): RowTone | null {
  if (!limit) return null;
  const percent = (used / limit) * 100;
  if (percent >= 100) return 'danger';
  return percent >= NEAR_PERCENT ? 'warning' : 'success';
}

const shortOfRoom = (usage: PlanUsageOut): boolean => (usage.connections.busy_last_7_days ?? 0) > 0;
const fellShort = (usage: PlanUsageOut): boolean => usage.connections.bigger_plan_gives_more && shortOfRoom(usage);

const GRAVITY: Record<MotiveTone, number> = { danger: 1, warning: 0 };

export function verdictOf(usage: PlanUsageOut, assistant: AssistantRead): UsageVerdict {
  const motives: Motive[] = [];
  const { status, percent } = usage.files;
  if (status === 'full' || status === 'near') {
    motives.push({ key: 'files', kind: 'files', tone: status === 'full' ? 'danger' : 'warning', fullness: percent ?? 0 });
  }
  const messages = messagesMotive(assistant);
  if (messages) motives.push(messages);
  if (fellShort(usage)) motives.push({ key: 'capacity', kind: 'capacity', tone: 'danger', fullness: 100 });

  const [motive] = [...motives].sort((a, b) => GRAVITY[b.tone] - GRAVITY[a.tone] || b.fullness - a.fullness);
  const full = (['people', 'devices', 'apps'] as const).filter((thing) => {
    const { used, limit } = usage[thing];
    return limit !== null && used !== null && used >= limit;
  });
  if (motive) return { tone: motive.tone, motive, full, neutral: null };
  const neutral = neutralReason(usage, assistant);
  return { tone: neutral ? 'neutral' : 'success', motive: null, full, neutral };
}

function messagesMotive(assistant: AssistantRead): Motive | null {
  if (!assistant || assistant === 'failed') return null;
  const tone = messagesTone(assistant.used, assistant.limit);
  if (tone !== 'danger' && tone !== 'warning') return null;
  return { key: 'assistant', kind: 'assistant', tone, fullness: (assistant.used / assistant.limit) * 100 };
}

/** Why there is no green with no motive; first what may still turn out to be one: «no need to upgrade» needs it all read. */
function neutralReason(usage: PlanUsageOut, assistant: AssistantRead): UsageVerdict['neutral'] {
  if (assistant === null) return 'checking';
  if (assistant === 'failed') return 'incomplete';
  return shortOfRoom(usage) ? 'capacity' : null;
}

function row(id: string, kind: UsageRow['kind'], fields: Partial<UsageRow>): UsageRow {
  return { id, kind, used: null, limit: null, percent: null, tone: 'success', pill: null, state: 'measured', ...fields };
}

function seats(kind: FullThing, usage: PlanUsageOut): UsageRow {
  const { used, limit } = usage[kind];
  if (limit === null) return row(kind, kind, { used, state: 'noLimit' });
  const percent = ((used ?? 0) / limit) * 100;
  return row(kind, kind, { used, limit, percent, pill: percent >= 100 ? 'full' : null });
}

function files(usage: PlanUsageOut): UsageRow {
  const { bytes, limit, percent, status } = usage.files;
  if (bytes === null) return row('files', 'files', { limit, state: 'notMeasured' });
  if (limit === null || status === null) return row('files', 'files', { used: bytes, state: 'noLimit' });
  const tone = status === 'full' ? 'danger' : status === 'near' ? 'warning' : 'success';
  return row('files', 'files', { used: bytes, limit, percent, tone, pill: status === 'within' ? null : status });
}

function assistantRow(read: AssistantRead): UsageRow {
  if (read === null) return row('assistant', 'assistant', { state: 'loading' });
  if (read === 'failed') return row('assistant', 'assistant', { state: 'unavailable' });
  const { used, limit } = read;
  if (limit === 0) return row('assistant', 'assistant', { used, limit, state: 'notIncluded' });
  const tone = messagesTone(used, limit) ?? 'success';
  const pill = tone === 'danger' ? 'full' : tone === 'warning' ? 'near' : null;
  return row('assistant', 'assistant', { used, limit, percent: (used / limit) * 100, tone, pill });
}

function capacity(usage: PlanUsageOut): UsageRow {
  const { peak_today: peak, limit } = usage.connections;
  if (peak === null) return row('capacity', 'capacity', { limit, state: 'notMeasured' });
  if (limit === null) return row('capacity', 'capacity', { used: peak, state: 'noLimit' });
  return row('capacity', 'capacity', {
    used: peak,
    limit,
    percent: (peak / limit) * 100,
    tone: fellShort(usage) ? 'danger' : 'success',
  });
}

/** Where a row goes: the fullest first, then what has no bar; capacity goes by the times it fell short, never by how full. */
function fullness(item: UsageRow, usage: PlanUsageOut): number {
  if (item.kind === 'capacity') return fellShort(usage) ? 100 : -2;
  return item.percent ?? -1;
}

/** What is in use, with no limit, bar or pill, while the Hub does not know the plan. */
function withoutThePlan(usage: PlanUsageOut): UsageRow[] {
  const plain = (item: UsageRow): UsageRow => (item.used === null ? item : { ...item, limit: null, percent: null, pill: null, tone: 'success', state: 'plain' });
  return [files(usage), seats('apps', usage), seats('people', usage), seats('devices', usage), capacity(usage)].map(plain);
}

export function usageRows(usage: PlanUsageOut, assistant: AssistantRead): UsageRow[] {
  if (!usage.known) return withoutThePlan(usage);
  const rows = [
    files(usage),
    seats('apps', usage),
    seats('people', usage),
    assistantRow(assistant),
    seats('devices', usage),
    capacity(usage),
  ];
  return rows
    .map((item, index) => ({ item, index, score: fullness(item, usage) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}
