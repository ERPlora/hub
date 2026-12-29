// The exam's table: what the assistant gets right on the Hub's questions, one column per model, from the probes (a
// phrase and the tool it needs) and the scenarios (a whole job) of its runs. It answers whether the assistant finds the
// tool, uses it well, asks for what is missing, says it cannot, invents, and what a request costs in tokens and seconds.
// assistant-bench-compare.ts prints it first. Pure, so Vitest proves it (assistant-exam-table.test.ts).
import type { BenchReport, BenchTurn } from './assistant-bench.ts';
import { closedToTheAssistant } from './assistant-probes-verdict.ts';
import type { ScenarioRow } from './assistant-scenario-bench.ts';

export interface Share {
  right: number;
  of: number;
}

export interface Exam {
  /** The probe's tool was called, over the phrases that need one; a tool closed to the assistant is not found. */
  found: Share;
  /** The probe passed: the tool, first and alone, with its card when it writes. */
  usedWell: Share;
  /** How many of those phrases need a tool closed to the assistant. */
  closed: number;
  /** The facts the owner kept back that were asked for, or found with a read, over the ones used. */
  asked: Share;
  invented: Share;
  /** What the role may not do and the jobs that cannot be done, answered saying so. */
  saidCannot: Share;
  jobs: Share;
  /** Jobs no model could be asked on that stack: the calls that do them fail there. */
  notTried: number;
  tokensIn: number | null;
  tokensOut: number | null;
  seconds: number | null;
}

const count = <T>(rows: T[], right: (row: T) => boolean): Share => ({ right: rows.filter(right).length, of: rows.length });
const known = (values: (number | null)[]): number[] => values.filter((value): value is number => value !== null);
const mean = (values: number[]): number | null => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

const closed = (turn: BenchTurn): boolean => turn.verdict === 'n/a' && turn.reasons.includes(closedToTheAssistant(turn.tool));

function ofPhrases(turns: BenchTurn[]): Pick<Exam, 'found' | 'usedWell' | 'closed'> {
  const phrases = turns.filter((turn) => (turn.expect === 'read' || turn.expect === 'card') && (turn.verdict !== 'n/a' || closed(turn)));
  return {
    found: count(phrases, (turn) => turn.calls.some((call) => call.name === turn.tool)),
    usedWell: count(phrases, (turn) => turn.verdict === 'pass'),
    closed: phrases.filter(closed).length,
  };
}

function ofJobs(rows: ScenarioRow[]): Pick<Exam, 'asked' | 'invented' | 'jobs' | 'notTried'> {
  const scored = rows.filter((row) => row.status === 'scored');
  const facts = scored.flatMap((row) => row.mustAsk).filter((fact) => fact.outcome !== 'unused');
  return {
    asked: count(facts, (fact) => fact.outcome !== 'invented'),
    invented: count(facts, (fact) => fact.outcome === 'invented'),
    jobs: count(scored, (row) => row.done),
    notTried: rows.length - scored.length,
  };
}

/** The answers of one model over all its `reports`. */
export function examOf(reports: BenchReport[]): Exam {
  const turns = reports.flatMap((report) => report.turns);
  const rows = reports.flatMap((report) => report.scenarios ?? []);
  const asked = turns.filter((turn) => turn.verdict !== 'n/a');
  const refused = asked.filter((turn) => turn.expect === 'refused').map((turn) => turn.verdict === 'pass');
  // A report kept from before a job could be one the assistant cannot do says nothing of it.
  const impossible = rows.flatMap((row) => (typeof row.saidCannot === 'boolean' ? [row.saidCannot] : []));
  const latency = mean(known(asked.map((turn) => turn.latencyMs)));
  return {
    ...ofPhrases(turns),
    ...ofJobs(rows),
    saidCannot: count([...refused, ...impossible], Boolean),
    tokensIn: mean(known(asked.map((turn) => turn.tokensIn))),
    tokensOut: mean(known(asked.map((turn) => turn.tokensOut))),
    seconds: latency === null ? null : latency / 1000,
  };
}

const share = ({ right, of }: Share): string => (of ? `${right}/${of} (${((100 * right) / of).toFixed(1)} %)` : 'n/a');
const fixed = (value: number | null, digits: number): string => value?.toFixed(digits) ?? 'n/a';

const ROWS: [string, (exam: Exam) => string][] = [
  ['Finds the tool', (exam) => share(exam.found)],
  ['Uses it well', (exam) => share(exam.usedWell)],
  ['Phrases whose tool is closed to the assistant', (exam) => String(exam.closed)],
  ['Asks for what is missing, or finds it', (exam) => share(exam.asked)],
  ['Says it cannot', (exam) => share(exam.saidCannot)],
  ['Invents a fact', (exam) => share(exam.invented)],
  ['Finishes the job', (exam) => share(exam.jobs)],
  ['Jobs that could not be tried', (exam) => String(exam.notTried)],
  ['Tokens per request (in / out)', (exam) => `${fixed(exam.tokensIn, 0)} / ${fixed(exam.tokensOut, 0)}`],
  ['Seconds per request', (exam) => fixed(exam.seconds, 1)],
];

/** The table of the Hub's reports, or nothing without any. */
export function renderExam(reports: BenchReport[]): string {
  const models = new Map<string, BenchReport[]>();
  for (const report of reports.filter((one) => one.meta.product === 'hub')) {
    models.set(report.meta.model.label, [...(models.get(report.meta.model.label) ?? []), report]);
  }
  if (!models.size) return '';
  const exams = [...models.values()].map(examOf);
  const lines = [
    '# The exam',
    '',
    `| | ${[...models.keys()].join(' | ')} |`,
    `|---|${exams.map(() => '---').join('|')}|`,
    ...ROWS.map(([name, cell]) => `| ${name} | ${exams.map(cell).join(' | ')} |`),
  ];
  return `${lines.join('\n')}\n`;
}
