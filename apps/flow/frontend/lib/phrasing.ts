// Words for what an automation does (WORKBOOK «Cómo son las páginas»). The server says WHICH events and
// actions exist (`flow.catalog.read`, already in the person's language for the app names); this file
// says what they are CALLED. Layered, as in the old module: a hand-written phrase for the known ones
// (`flow.events.*`, `flow.actions.*`), composed from the app and a dictionary of facts and verbs for the
// rest, and the raw words for what nobody wrote down yet. An event or action without a phrase is still
// offered: hiding it would be a gap, naming it plainly is only cosmetic.
import { formatTimeOfDay, type StatusPillTone } from '@erplora/ui/components';

import type { CatalogActionOut, CatalogOut } from '../operations/catalog';
import type { Step, Trigger } from '../operations/document';
import type { ClauseOut } from '../operations/dry_run';
import type { RunStatus } from '../operations/fields';
import type { LogEntry } from '../operations/runs';
import { callOrigin, delayParts, valueToParts } from './document';
import { isPath } from './paths';

/** The translator the phrasing needs: `t` and `te` of the app, its language and the business's clock. */
export interface Phrasing {
  t: (key: string, named?: Record<string, unknown>) => string;
  te: (key: string) => boolean;
  locale: string;
  /** The business's time zone; unknown until it answers. */
  timeZone?: string;
}

const key = (name: string): string => name.replaceAll('.', '__');

function humanize(text: string): string {
  return text.replaceAll('_', ' ');
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** `text` between the quotation marks of the person's language: “Big sale”, «Venta grande». */
export function quoted(text: string, p: Phrasing): string {
  return p.t('flow.quoted', { text });
}

/** The app's visible name, in the person's language, from the catalog; `null` while it cannot be named (the catalog
 *  still on its way, not read, or an app that is not on): its internal label is never shown. */
function appName(label: string, catalog: CatalogOut | null | undefined): string | null {
  return (
    catalog?.events.find((event) => event.app === label)?.app_name ??
    catalog?.actions.find((action) => action.app === label)?.app_name ??
    null
  );
}

/** «a sale is charged», or «Customers: group deleted» for an event without a phrase («Group deleted» while its app
 *  cannot be named). */
export function eventLabel(name: string, catalog: CatalogOut | null | undefined, p: Phrasing): string {
  const curated = `flow.events.${key(name)}`;
  if (p.te(curated)) return p.t(curated);
  const [app = name, entity = '', fact = ''] = name.split('.');
  const factKey = `flow.facts.${fact}`;
  const factWord = p.te(factKey) ? p.t(factKey) : humanize(fact);
  const what = `${humanize(entity)} ${factWord}`.trim();
  const named = appName(app, catalog);
  return named ? `${named}: ${what}` : capitalize(what);
}

/** The host of a call's address written by hand (`api.example.com`), or `null`. */
function callHost(url: string): string | null {
  const origin = callOrigin(url);
  return origin ? origin.slice('https://'.length) : null;
}

/** «Create a task», or «Create · Reservations (waitlist)» for an action without a phrase; a call's
 *  permission (`http:https://host`) is «Call host». */
export function actionLabel(name: string, catalog: CatalogOut | null | undefined, p: Phrasing): string {
  if (name.startsWith('http:')) return p.t('flow.steps.describe.http', { host: callHost(name.slice('http:'.length)) ?? name.slice('http:'.length) });
  const curated = `flow.actions.${key(name)}`;
  if (p.te(curated)) return p.t(curated);
  const [app = name, entity = '', verb = ''] = name.split('.');
  const verbKey = `flow.verbs.${verb}`;
  const verbWord = p.te(verbKey) ? p.t(verbKey) : humanize(verb);
  const named = appName(app, catalog);
  return named ? `${verbWord} · ${named} (${humanize(entity)})` : `${verbWord} (${humanize(entity)})`;
}

/** The action or read `name` of the catalog, if this business has it. */
export function actionIn(catalog: CatalogOut | null | undefined, name: string | null | undefined): CatalogActionOut | undefined {
  return catalog?.actions.find((action) => action.name === name);
}

/** «Title», or «Party size» for a field without a word; with its `action`, the words that action gives it first
 *  (the inbox's «Sort order», never a Sales «Order»). */
export function fieldLabel(name: string, p: Phrasing, action?: CatalogActionOut | null): string {
  const own = action?.fields.find((field) => field.name === name)?.title;
  if (own) return own;
  const known = `flow.fields.${name}`;
  return p.te(known) ? p.t(known) : capitalize(humanize(name));
}

/** The words of each part of `path`, a datum a step of `action` leaves: its action's for the part, else the common word. */
function leftLabel(path: readonly string[], action: CatalogActionOut | undefined, p: Phrasing): string {
  return path.map((part, index) => action?.output_titles?.[path.slice(0, index + 1).join('.')] ?? fieldLabel(part, p)).join(' › ');
}

/** Where a datum comes from: «Customer › Name», «1. Create a task › Number». */
export function pathLabel(path: string, steps: readonly Step[], catalog: CatalogOut | null | undefined, p: Phrasing): string {
  const [root, ...rest] = path.split('.');
  if (root === 'input' && rest.length) return rest.map((part) => fieldLabel(part, p)).join(' › ');
  if (root === 'secret' && rest.length === 1) return p.t('flow.picker.secret', { name: rest[0] });
  if (path === 'run.idempotency_key') return p.t('flow.picker.idempotencyKey');
  if (root === 'steps' && rest.length >= 2) {
    const index = steps.findIndex((step) => step.id === rest[0]);
    const step = steps[index];
    // A step the automation no longer has (or one that leaves nothing): its datum alone.
    if (!step || step.kind === 'condition' || step.kind === 'delay') return rest.slice(1).map((part) => fieldLabel(part, p)).join(' › ');
    // A question or a request to the assistant is named by its kind: what it asks can run to paragraphs.
    const what =
      step.kind === 'command' || step.kind === 'query'
        ? actionLabel(step.operation, catalog, p)
        : step.kind === 'http'
          ? describeStep(step, steps, catalog, p)
          : p.t(`flow.steps.add.${step.kind}`);
    return `${index + 1}. ${what} › ${leftLabel(rest.slice(1), actionIn(catalog, 'operation' in step ? step.operation : null), p)}`;
  }
  return path;
}

/** A date and time in the business's zone, in the person's language. */
export function formatDate(iso: string, locale: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(date);
}

/** «When a sale is charged», «Every Friday at 6:00 PM», «Only when you press Run»… */
export function describeTrigger(trigger: Trigger, catalog: CatalogOut | null | undefined, p: Phrasing): string {
  if (trigger.kind === 'event') {
    return trigger.event ? p.t('flow.trigger.describe.event', { event: eventLabel(trigger.event, catalog, p) }) : p.t('flow.trigger.describe.noEvent');
  }
  if (trigger.kind === 'schedule') {
    if (trigger.every === 'week') {
      return p.t('flow.trigger.describe.week', { weekday: p.t(`flow.trigger.weekdays.${trigger.weekday ?? 0}`), time: formatTimeOfDay(trigger.time, p.locale) });
    }
    if (trigger.every === 'month') return p.t('flow.trigger.describe.month', { day: trigger.day ?? 1, time: formatTimeOfDay(trigger.time, p.locale) });
    return p.t('flow.trigger.describe.day', { time: formatTimeOfDay(trigger.time, p.locale) });
  }
  if (trigger.kind === 'at') return trigger.at ? p.t('flow.trigger.describe.at', { date: formatDate(trigger.at, p.locale, p.timeZone) }) : p.t('flow.trigger.describe.noDate');
  return p.t('flow.trigger.describe.manual');
}

/** «1 hour», «90 minutes», «2 days». */
export function describeDuration(seconds: number, p: Phrasing): string {
  const { amount, unit } = delayParts(seconds);
  return `${amount} ${p.t(`flow.steps.units.${unit}.${amount === 1 ? 'one' : 'many'}`)}`;
}

/** «Wait 1 hour». */
export function describeDelay(seconds: number, p: Phrasing): string {
  const { amount, unit } = delayParts(seconds);
  return p.t('flow.steps.wait', { amount, unit: p.t(`flow.steps.units.${unit}.${amount === 1 ? 'one' : 'many'}`) });
}

function valueText(value: unknown, p: Phrasing): string {
  if (value === true) return p.t('flow.steps.yes');
  if (value === false) return p.t('flow.steps.no');
  if (Array.isArray(value)) return value.map((item) => valueText(item, p)).join(', ');
  if (value === null || value === undefined) return '—';
  if (value === '') return p.t('flow.steps.empty');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** «Total greater than or equal to 10000», «Customer present: yes». */
export function describeClause(clause: Pick<ClauseOut, 'path' | 'op' | 'value'>, steps: readonly Step[], catalog: CatalogOut | null | undefined, p: Phrasing): string {
  const what = pathLabel(clause.path, steps, catalog, p);
  const op = p.t(`flow.steps.operators.${clause.op}`);
  if (clause.op === 'exists') return `${what} ${op}: ${valueText(clause.value, p)}`;
  // Another datum is named in words, never by its path.
  const named = (value: unknown): unknown => (isPath(value) ? pathLabel(String(value), steps, catalog, p) : value);
  const value = Array.isArray(clause.value) ? clause.value.map(named) : named(clause.value);
  return `${what} ${op} ${valueText(value, p)}`;
}

/** A step's own text (a question, what it asks the assistant) with each datum inserted in it named by its words, in
 *  quotes («Customer › Name»), never by its path. */
export function inWords(value: string | undefined, named: (path: string) => string, p: Phrasing): string {
  return valueToParts(value)
    .map((part) => (part.kind === 'field' ? quoted(named(part.path), p) : part.text))
    .join('')
    .trim();
}

/** What a step does, in one line (the card's title). */
export function describeStep(step: Step, steps: readonly Step[], catalog: CatalogOut | null | undefined, p: Phrasing): string {
  if (step.kind === 'delay') return describeDelay(step.seconds, p);
  if (step.kind === 'condition') {
    const clauses = Object.entries(step.when ?? {}).flatMap(([path, comparisons]) =>
      Object.entries(comparisons ?? {}).map(([op, value]) => describeClause({ path, op: op as ClauseOut['op'], value }, steps, catalog, p)),
    );
    return clauses.length ? clauses.join('; ') : p.t('flow.steps.describe.noCondition');
  }
  if (step.kind === 'http') {
    const host = callHost(step.url);
    return host ? p.t('flow.steps.describe.http', { host }) : p.t('flow.steps.describe.noHttp');
  }
  const named = (path: string): string => pathLabel(path, steps, catalog, p);
  if (step.kind === 'ask') {
    const title = inWords(step.title, named, p);
    return title ? p.t('flow.steps.describe.ask', { title }) : p.t('flow.steps.describe.noAsk');
  }
  if (step.kind === 'assistant') {
    const prompt = inWords(step.prompt, named, p);
    return prompt ? p.t('flow.steps.describe.assistant', { prompt }) : p.t('flow.steps.describe.noAssistant');
  }
  if (!step.operation) return p.t('flow.steps.noAction');
  const action = actionLabel(step.operation, catalog, p);
  return step.kind === 'query' ? p.t('flow.steps.describe.query', { action }) : action;
}

/** How a run ended, with the tone of what it means (a condition that stopped it is no error). */
export function runStatusPill(status: RunStatus, p: Phrasing, log: readonly LogEntry[] = []): { tone: StatusPillTone; label: string } {
  const tones: Record<RunStatus, StatusPillTone> = {
    running: 'info',
    waiting: 'warning',
    calling: 'info',
    asking: 'warning',
    succeeded: 'success',
    stopped: 'info',
    failed: 'danger',
    cancelled: 'neutral',
  };
  if (waitsForAssistant(status, log)) return { tone: tones.calling, label: p.t('flow.history.statuses.thinking') };
  return { tone: tones[status], label: p.t(`flow.history.statuses.${status}`) };
}

/** A run parked on «Ask the assistant» waits for the assistant, not for another system (FLOW-F38): also between two
 *  of its turns, when its last line is what the assistant used. */
export function waitsForAssistant(status: RunStatus, log: readonly LogEntry[]): boolean {
  return status === 'calling' && log.at(-1)?.kind === 'assistant';
}

/** Active, paused, or on without the permissions it asks for («Unfinished»). */
export function statePill(flow: { enabled: boolean; missing_grants: readonly string[] }, p: Phrasing): { tone: StatusPillTone; label: string } {
  if (!flow.enabled) return { tone: 'neutral', label: p.t('flow.paused') };
  if (flow.missing_grants.length) return { tone: 'warning', label: p.t('flow.unfinished') };
  return { tone: 'success', label: p.t('flow.active') };
}
