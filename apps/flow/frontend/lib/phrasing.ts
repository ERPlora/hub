// Words for what an automation does (WORKBOOK «Cómo son las páginas»). The server says WHICH events and
// actions exist (`flow.catalog.read`, already in the person's language for the app names); this file
// says what they are CALLED. Layered, as in the old module: a hand-written phrase for the known ones
// (`flow.events.*`, `flow.actions.*`), composed from the app and a dictionary of facts and verbs for the
// rest, and the raw words for what nobody wrote down yet. An event or action without a phrase is still
// offered: hiding it would be a gap, naming it plainly is only cosmetic.
import { formatDateTime, formatTimeOfDay, type StatusPillTone } from '@erplora/ui/components';

import type { CatalogOut, EventChoiceOut } from '../operations/catalog';
import type { Condition, Step, Trigger } from '../operations/document';
import type { ClauseOut } from '../operations/dry_run';
import type { RunStatus } from '../operations/fields';
import type { FlowState } from '../operations/flows';
import type { LogEntry } from '../operations/runs';
import { callOrigin, conditionRows, delayParts, type DelayUnit, valueToParts } from './document';
import { figureText, joined } from './figures';
import { isPath } from './paths';

/** The translator the phrasing needs: `t` and `te` of the app, its language and the business's clock. */
export interface Phrasing {
  t: (key: string, named?: Record<string, unknown>) => string;
  te: (key: string) => boolean;
  locale: string;
  /** The business's time zone; undefined until it answers. */
  timeZone: string | undefined;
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

/** «Title», or «Party size» for a field without a word. A name that means something else in another app goes, in a
 *  step of `operation`, by the word of its own app (`flow.fieldsOf.<app>__<entity>`): an email's «Para», never «Hasta». */
export function fieldLabel(name: string, p: Phrasing, operation?: string): string {
  const [app, entity] = operation?.split('.') ?? [];
  const own = `flow.fieldsOf.${app}__${entity}.${name}`;
  if (operation && p.te(own)) return p.t(own);
  const known = `flow.fields.${name}`;
  return p.te(known) ? p.t(known) : capitalize(humanize(name));
}

/** What a text about an automation is said with: its steps, the catalog, the words of the screen and the event it
 *  starts on, whose data are `input.*`. */
export interface FlowWords {
  steps: readonly Step[];
  catalog: CatalogOut | null | undefined;
  p: Phrasing;
  event?: string;
}

/** The values the datum `path` takes when they are a list, each with its words: those the event's app lists for what it
 *  brings (`input.direction`, `input.source.type`) and those of what a step leaves (`steps.s1.priority`); `undefined`
 *  for any other datum. */
export function datumChoices(path: string, w: Pick<FlowWords, 'catalog' | 'event' | 'steps'>): readonly EventChoiceOut[] | undefined {
  const [root, id, ...datum] = path.split('.');
  let listed: readonly EventChoiceOut[] | undefined;
  if (root === 'input') listed = w.catalog?.events.find((event) => event.name === w.event)?.choices?.[path.slice('input.'.length)];
  if (root === 'steps') {
    const step = w.steps.find((one) => one.id === id);
    const operation = step && 'operation' in step ? step.operation : undefined;
    listed = w.catalog?.actions.find((action) => action.name === operation)?.output_choices?.[datum.join('.')];
  }
  return listed?.length ? listed : undefined;
}

/** The comparisons whose value is one of the list of its datum: equal, not equal or one of them. */
const FROM_A_LIST: ReadonlySet<string> = new Set(['eq', 'neq', 'in']);

/** What the value of a comparison is chosen from when its datum takes those of a list: the list and, after it, each value it
 *  already has that is not there (typed before its app listed them), kept and marked; `undefined` when it is typed. */
export function listedValues({ path, op, value }: Pick<ClauseOut, 'path' | 'op' | 'value'>, w: FlowWords): readonly EventChoiceOut[] | undefined {
  const listed = FROM_A_LIST.has(op) ? datumChoices(path, w) : undefined;
  const kept = (one: unknown): one is string | number => (typeof one === 'string' && one !== '' && !isPath(one)) || typeof one === 'number';
  const off = [value].flat().filter(kept).filter((one) => !listed?.some((choice) => choice.value === one));
  return listed && [...listed, ...off.map((one) => ({ value: one, label: w.p.t('flow.steps.notInList', { value: one }) }))];
}

/** What a step's own options leave of it (FLOW-F25): whether it was skipped, whether it failed and with which code. An
 *  action may leave something else by the same name (the days a bulk create skipped), said by its own word. */
function optionLabel(name: string, step: Step, p: Phrasing): string | undefined {
  const skips = 'run_if' in step && !!step.run_if;
  const carriesOn = 'on_error' in step && step.on_error === 'continue';
  const left = name === 'skipped' ? skips : carriesOn && (name === 'failed' || name === 'error_code');
  return left ? p.t(`flow.steps.options.left.${name}`) : undefined;
}

/** A datum step `id` leaves: «1. Create a task › Number»; of a step the automation no longer has (or one that leaves
 *  nothing), the datum alone. */
function leftLabel(id: string, datum: readonly string[], w: FlowWords): string {
  const { steps, catalog, p } = w;
  const index = steps.findIndex((step) => step.id === id);
  const step = steps[index];
  if (!step || step.kind === 'condition' || step.kind === 'delay') return datum.map((part) => fieldLabel(part, p)).join(' › ');
  const operation = 'operation' in step ? step.operation : undefined;
  // A question or a request to the assistant is named by its kind: what it asks can run to paragraphs.
  let what = p.t(`flow.steps.add.${step.kind}`);
  if (operation !== undefined) what = actionLabel(operation, catalog, p);
  else if (step.kind === 'http') what = describeStep(step, w);
  const own = datum.length === 1 ? optionLabel(datum[0], step, p) : undefined;
  return `${index + 1}. ${what} › ${own ?? datum.map((part) => fieldLabel(part, p, operation)).join(' › ')}`;
}

/** Where a datum comes from: «Customer › Name», «1. Create a task › Number». */
export function pathLabel(path: string, w: FlowWords): string {
  const { p } = w;
  const [root, ...rest] = path.split('.');
  if (root === 'input' && rest.length) return rest.map((part) => fieldLabel(part, p)).join(' › ');
  if (root === 'secret' && rest.length === 1) return p.t('flow.picker.secret', { name: rest[0] });
  if (path === 'run.idempotency_key') return p.t('flow.picker.idempotencyKey');
  if (root === 'steps' && rest.length >= 2) return leftLabel(rest[0], rest.slice(1), w);
  return path;
}

/** A date and time in the business's zone (undefined only until it answers), in the person's language. */
export function formatDate(iso: string, locale: string, timeZone: string | undefined): string {
  return formatDateTime(iso, locale, { timeZone });
}

/** «When a sale is charged», «Every Friday at 6:00 PM», «Only when you press Run»… */
export function describeTrigger(trigger: Trigger, catalog: CatalogOut | null | undefined, p: Phrasing): string {
  if (trigger.kind === 'event') {
    return trigger.event ? p.t('flow.trigger.describe.event', { event: eventLabel(trigger.event, catalog, p) }) : p.t('flow.trigger.describe.noEvent');
  }
  if (trigger.kind === 'schedule') {
    if (trigger.every === 'week') {
      return p.t(`flow.trigger.describe.week.${trigger.weekday ?? 0}`, { time: formatTimeOfDay(trigger.time, p.locale) });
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

/** «Wait 1 hour»; in `chosen` when it is whole in it. */
export function describeDelay(seconds: number, p: Phrasing, chosen?: DelayUnit): string {
  const { amount, unit } = delayParts(seconds, chosen);
  return p.t('flow.steps.wait', { amount, unit: p.t(`flow.steps.units.${unit}.${amount === 1 ? 'one' : 'many'}`) });
}

function valueText(value: unknown, p: Phrasing): string {
  if (value === true) return p.t('flow.steps.yes');
  if (value === false) return p.t('flow.steps.no');
  if (Array.isArray(value)) return joined(value.map((item) => valueText(item, p)));
  if (value === null || value === undefined) return '—';
  if (value === '') return p.t('flow.steps.empty');
  return typeof value === 'object' ? JSON.stringify(value) : figureText(value, p.locale);
}

/** «Total greater than or equal to 10000», «Customer present: yes». */
export function describeClause(clause: Pick<ClauseOut, 'path' | 'op' | 'value'>, w: FlowWords): string {
  const { p } = w;
  const what = pathLabel(clause.path, w);
  const op = p.t(`flow.steps.operators.${clause.op}`);
  if (clause.op === 'exists') return `${what} ${op}: ${valueText(clause.value, p)}`;
  // Another datum is named in words, never by its path; a value of its list, by its words, and one off that list, said so.
  const listed = listedValues(clause, w) ?? datumChoices(clause.path, w);
  const named = (value: unknown): unknown => (isPath(value) ? pathLabel(String(value), w) : (listed?.find((choice) => choice.value === value)?.label ?? value));
  const value = Array.isArray(clause.value) ? clause.value.map(named) : named(clause.value);
  // «Contains» looks for the text as it is written.
  const literal = clause.op === 'contains' && (typeof value === 'number' || (typeof value === 'string' && value !== ''));
  return `${what} ${op} ${literal ? String(value) : valueText(value, p)}`;
}

/** Every comparison of a condition, «Total greater than 10000; Customer present: yes»; one still without its datum is not said. */
export function describeCondition(condition: Condition | undefined, w: FlowWords): string {
  return conditionRows(condition)
    .filter((row) => row.path)
    .map((row) => describeClause(row, w))
    .join('; ');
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
export function describeStep(step: Step, w: FlowWords): string {
  const { catalog, p } = w;
  if (step.kind === 'delay') return describeDelay(step.seconds, p);
  if (step.kind === 'condition') {
    return describeCondition(step.when, w) || p.t('flow.steps.describe.noCondition');
  }
  if (step.kind === 'http') {
    const host = callHost(step.url);
    return host ? p.t('flow.steps.describe.http', { host }) : p.t('flow.steps.describe.noHttp');
  }
  const named = (path: string): string => pathLabel(path, w);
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

const STATE_TONES: Record<FlowState, StatusPillTone> = { active: 'success', paused: 'neutral', unfinished: 'warning' };

/** The pill of a state: active, paused, or on without the permissions it asks for («Unfinished»). */
export const stateWords = (state: FlowState, p: Phrasing): { tone: StatusPillTone; label: string } => ({ tone: STATE_TONES[state], label: p.t(`flow.${state}`) });

/** The pill of an automation whose state is not read from the server (one being edited), worked out as it does. */
export function statePill(flow: { enabled: boolean; missing_grants: readonly string[] }, p: Phrasing): { tone: StatusPillTone; label: string } {
  if (!flow.enabled) return stateWords('paused', p);
  return stateWords(flow.missing_grants.length ? 'unfinished' : 'active', p);
}
