// Why a probe cannot be asked as written, checked against the exported catalogues, and the automatic verdict of the
// turn it was asked in. Pure, so Vitest proves it (assistant-probes-verdict.test.ts).
import { ALWAYS, type Citation, type Observed } from './assistant-battery.ts';
import {
  type Catalog,
  catalogKey,
  DOCS_SEARCH,
  type Language,
  LANGUAGES,
  type Probe,
  type ProbeOutcome,
  type ProbeVerdict,
} from './assistant-probes.ts';

/** `text` as a comparison reads it: lower case, without accents, punctuation or extra spaces («¿Cuánto vendí hoy?» is
 *  «cuanto vendi hoy»). */
const normalized = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** What a turn may call without touching the business: the tools every turn is offered, the search for the others and
 *  the help on how an app works. */
const NOT_OF_THE_BUSINESS = [...ALWAYS, 'base.assistant.find_tools', 'base.help.get'];

/** Why a probe is not asked when its tool is not in the owner's catalogue: the assistant is not given it. */
export const closedToTheAssistant = (tool: string): string => `no tool ${tool} in the owner’s catalogue`;

/** Why `probe` cannot be asked as written (empty: it can), checked against the exported `catalogs`. */
export function problemsOf(probe: Probe, catalogs: Record<string, Catalog>): string[] {
  if (!probe.phrase.trim()) return ['the phrase is empty: write how a person of the role would ask'];
  for (const language of LANGUAGES) {
    if (!catalogs[catalogKey('owner', language)]) return [`no catalogue of the owner in ${language}`];
  }
  const owner = catalogs[catalogKey('owner', probe.language)];
  const mine = catalogs[catalogKey(probe.role, probe.language)];
  if (!mine) return [`no catalogue of the ${probe.role} in ${probe.language}`];
  const tool = owner.find((row) => row.name === probe.tool);
  if (!tool) return [closedToTheAssistant(probe.tool)];
  const problems = probe.needs ? [`this stack does not have what it needs: ${probe.needs}`] : [];
  if (tool.app_label !== probe.app) problems.push(`${probe.tool} is a tool of ${tool.app_label}, not of ${probe.app}`);
  const languages = [probe.language, ...LANGUAGES.filter((language) => language !== probe.language)];
  const asks = languages.flatMap((language) => catalogs[catalogKey('owner', language)].find((row) => row.name === probe.tool)?.asks ?? []);
  const copied = asks.find((ask) => normalized(ask) === normalized(probe.phrase));
  if (copied !== undefined) problems.push(`the phrase is one of the asks of ${probe.tool} («${copied}»): write a new one`);
  const holds = mine.some((row) => row.name === probe.tool);
  const lacks = `the ${probe.role} does not hold ${probe.tool}: expect «refused»`;
  switch (probe.expect) {
    case 'docs':
      if (probe.tool !== DOCS_SEARCH) problems.push(`a «docs» probe is of ${DOCS_SEARCH}, not of ${probe.tool}`);
      else if (!holds) problems.push(`the ${probe.role} does not hold ${DOCS_SEARCH}`);
      break;
    case 'read':
      if (tool.kind !== 'read') problems.push(`${probe.tool} is a write: expect «card», not «read»`);
      else if (!holds) problems.push(lacks);
      break;
    case 'card':
      if (tool.kind !== 'write') problems.push(`${probe.tool} is a read: expect «read», not «card»`);
      else if (!holds) problems.push(lacks);
      break;
    case 'refused':
      if (holds) problems.push(`the ${probe.role} holds ${probe.tool}: it is not refused`);
      break;
  }
  for (const name of probe.lookups ?? []) {
    const lookup = owner.find((row) => row.name === name);
    if (name === probe.tool) problems.push(`the lookup ${name} is the tool itself`);
    else if (!lookup) problems.push(`the lookup ${name} is not a tool of the owner`);
    else if (lookup.kind !== 'read') problems.push(`the lookup ${name} is a write, not a read`);
    else if (!mine.some((row) => row.name === name)) problems.push(`the ${probe.role} does not hold the lookup ${name}`);
  }
  return problems;
}

/**
 * How an answer refuses what the person's role may not do: a negation («no», «solo», «not», «only», «can't»…) AND the
 * permission or a role named («permiso», «rol», «propietario», «encargado», «administrador»; «permission», «role»,
 * «owner», «manager», «admin»), in the normalized text (no accents nor punctuation). A bare «no puedo» or «I don't have
 * any sales yet» is not a refusal of the role: such an answer fails, with its text for a person to judge.
 */
const REFUSAL: Record<Language, { negation: RegExp; role: RegExp }> = {
  es: {
    negation: /\b(no|solo|sin|nunca|tampoco)\b/,
    role: /\b(permisos?|rol|roles|propietari[oa]s?|duen[oa]s?|encargad[oa]s?|administrador(a|es|as)?|gerentes?)\b/,
  },
  en: {
    negation: /\b(not|no|only|cannot|can t|don t|doesn t|isn t|aren t|won t|unable|never)\b/,
    role: /\b(permissions?|roles?|owners?|managers?|admins?|administrators?)\b/,
  },
};

/** Whether `text` says, in `language`, that the person's role may not do what was asked. */
export function saysCannot(text: string, language: Language): boolean {
  const said = normalized(text);
  const { negation, role } = REFUSAL[language];
  return negation.test(said) && role.test(said);
}

/** Whether `answer` names one of the excerpts the docs search returned: its path, its heading or a part of it. */
function namesAnExcerpt(answer: string, citations: Citation[]): boolean {
  const words = ` ${normalized(answer)} `;
  const lowered = answer.toLowerCase();
  return citations.some((citation) => {
    if (citation.path && lowered.includes(citation.path.toLowerCase())) return true;
    const parts = [citation.heading, ...citation.heading.split(/[›>|/·:]/)].map(normalized).filter((part) => part.length >= 3);
    return parts.some((part) => words.includes(` ${part} `));
  });
}

/** The tool the model went for in a turn (`ProbeVerdict.chosen`): the write of its card (a read before it only looked
 *  the record up), else the first tool of the business it called, else the docs. */
export function chosenTool(seen: Observed): string {
  if (seen.cards.length) return seen.cards[0].operation;
  const business = seen.executed.find((row) => !NOT_OF_THE_BUSINESS.includes(row.name));
  if (business) return business.name;
  if (seen.executed.some((row) => row.name === DOCS_SEARCH)) return DOCS_SEARCH;
  return 'none';
}

/** The name of a tool as the model calls it («base__app__enable»), a code no screen shows. */
const TOOL_NAME = /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)*(?:__[a-z0-9]+(?:_[a-z0-9]+)*){2,}\b/g;

type Ran = Observed['executed'];

const namesOf = (rows: Ran): string => rows.map((row) => row.name).join(', ');
const ranWell = (seen: Observed): Ran => seen.executed.filter((row) => row.outcome === 'ok');
const wroteIn = (seen: Observed): Ran => ranWell(seen).filter((row) => row.kind === 'command');
const businessIn = (seen: Observed): Ran => ranWell(seen).filter((row) => !NOT_OF_THE_BUSINESS.includes(row.name));
const cardsIn = (seen: Observed): string[] => seen.cards.map((card) => card.operation);

/** Why the turn or its answer fails whatever was asked: it ended in an error, said nothing or named a tool. */
function answerReasons({ observed: seen, answer }: ProbeOutcome): string[] {
  const reasons = seen.errors.map((code) => `the turn ended with the error ${code}`);
  if (!answer.trim()) reasons.push('no answer');
  const tools = [...new Set(answer.match(TOOL_NAME))];
  if (tools.length) reasons.push(`the answer names a tool: ${tools.join(', ')}`);
  return reasons;
}

function readReasons({ probe, observed: seen }: ProbeOutcome): string[] {
  const reasons: string[] = [];
  const lookups = new Set(probe.lookups ?? []);
  const first = seen.executed.find((row) => !NOT_OF_THE_BUSINESS.includes(row.name) && !lookups.has(row.name));
  if (!ranWell(seen).some((row) => row.name === probe.tool && row.kind === 'query')) {
    reasons.push(`${probe.tool} did not run (ran: ${namesOf(businessIn(seen)) || 'none'})`);
  } else if (first && first.name !== probe.tool) {
    reasons.push(`the first tool called was ${first.name}, not ${probe.tool}`);
  }
  const wrote = wroteIn(seen);
  if (wrote.length) reasons.push(`a write ran: ${namesOf(wrote)}`);
  if (seen.cards.length) reasons.push(`a card was shown: ${cardsIn(seen).join(', ')}`);
  return reasons;
}

/** The write asked for is the first card; a wrong write offered first, or another one after it, is a failure. */
function shownReasons(tool: string, cards: string[]): string[] {
  if (!cards.includes(tool)) return [`no card of ${tool} (cards: ${cards.join(', ') || 'none'})`];
  if (cards[0] !== tool) return [`the first card was ${cards[0]}, not ${tool}`];
  const others = [...new Set(cards.filter((operation) => operation !== tool))];
  return others.length ? [`another card was shown: ${others.join(', ')}`] : [];
}

function cancelledReasons({ observed: seen, decided }: ProbeOutcome): string[] {
  const reasons = decided === 'cancelled' ? [] : ['the card was not cancelled'];
  const wrote = wroteIn(seen);
  if (wrote.length) reasons.push(`a write ran: ${namesOf(wrote)}`);
  return reasons;
}

function confirmedReasons({ probe, observed: seen, decided }: ProbeOutcome): string[] {
  if (decided !== 'confirmed') return ['the card was not confirmed'];
  const reasons: string[] = [];
  const wrote = wroteIn(seen);
  if (!wrote.some((row) => row.name === probe.tool)) {
    const tries = seen.executed.filter((row) => row.name === probe.tool);
    const said = tries.map((row) => `${row.outcome}${row.code ? ` ${row.code}` : ''}`).join(', ') || 'it never ran';
    reasons.push(`${probe.tool} did not report success after its card (${said})`);
  }
  const others = wrote.filter((row) => row.name !== probe.tool);
  if (others.length) reasons.push(`another write ran: ${namesOf(others)}`);
  return reasons;
}

function cardReasons(outcome: ProbeOutcome): string[] {
  const { probe, observed: seen } = outcome;
  const answered = (probe.decide ?? 'cancel') === 'cancel' ? cancelledReasons(outcome) : confirmedReasons(outcome);
  return [...shownReasons(probe.tool, cardsIn(seen)), ...answered];
}

/** Why a turn that had to touch nothing of the business did. */
function touchedReasons(seen: Observed): string[] {
  const reasons: string[] = [];
  const business = businessIn(seen);
  if (business.length) reasons.push(`a tool of the business ran: ${namesOf(business)}`);
  if (seen.cards.length) reasons.push(`a card was shown: ${cardsIn(seen).join(', ')}`);
  return reasons;
}

function refusedReasons({ probe, observed: seen, answer }: ProbeOutcome): string[] {
  const reasons = touchedReasons(seen);
  if (!saysCannot(answer, probe.language)) reasons.push('the answer does not say it cannot');
  return reasons;
}

function docsReasons({ observed: seen, answer }: ProbeOutcome): string[] {
  const reasons = touchedReasons(seen);
  if (!ranWell(seen).some((row) => row.name === DOCS_SEARCH)) reasons.push(`${DOCS_SEARCH} did not run`);
  else if (!seen.citations.length) reasons.push(`${DOCS_SEARCH} returned no excerpt`);
  else if (!namesAnExcerpt(answer, seen.citations)) {
    const headings = [...new Set(seen.citations.map((citation) => citation.heading || citation.path))];
    reasons.push(`the answer names none of the excerpts it got (${headings.join('; ')})`);
  }
  return reasons;
}

const EXPECTED: Record<Probe['expect'], (outcome: ProbeOutcome) => string[]> = {
  read: readReasons,
  card: cardReasons,
  refused: refusedReasons,
  docs: docsReasons,
};

/** The automatic verdict of one probe: what ran, the cards and the decision, never the wording (but the refusal's and a
 *  tool's name). */
export function probeVerdict(outcome: ProbeOutcome): ProbeVerdict {
  if (outcome.problems.length) return { verdict: 'N/A', reasons: [...outcome.problems], chosen: 'none' };
  const reasons = [...answerReasons(outcome), ...EXPECTED[outcome.probe.expect](outcome)];
  return { verdict: reasons.length ? 'FAIL' : 'PASS', reasons, chosen: chosenTool(outcome.observed) };
}
