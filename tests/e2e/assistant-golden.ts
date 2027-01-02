// A scenario's setup and golden path (assistant-scenario.ts): tool calls run in the business `a` as its owner, with no
// model, through the assistant's tool runner (`live.assistant.run_tool`), as the probes' setup does and as the API runs
// a write once the person said yes in the browser's assistant. A step may take a value from an earlier step's result (`{"$ref": "<id>", "where": {...}, "take": "id"}`), so the steps run in batches of one shell
// each. Pure but for the executor it is given, so Vitest proves it (assistant-golden.test.ts).
import type { ToolStep } from './assistant-scenario.ts';
import { hubShellCommand, type ShellCommand } from './assistant-setup.ts';

/** What one step answered: the outcome and code of the tool and its content (the result's JSON). */
export interface StepRun {
  tool: string;
  outcome: string;
  code: string;
  content: string;
}

export interface StepsRun {
  results: StepRun[];
  failed: { step: number; tool: string; why: string } | null;
}

export type Executor = (batch: ToolStep[]) => StepRun[];

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const isRef = (value: unknown): value is { $ref: string; where?: Raw; take: string } => isObject(value) && typeof value.$ref === 'string';
const plain = (value: unknown): unknown => (typeof value === 'string' ? value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() : value);

function matching(value: unknown, where: Raw): Raw | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = matching(item, where);
      if (found) return found;
    }
    return undefined;
  }
  if (!isObject(value)) return undefined;
  if (Object.entries(where).every(([key, wanted]) => plain(value[key]) === plain(wanted))) return value;
  return matching(Object.values(value), where);
}

function lookUp(ref: { $ref: string; where?: Raw; take: string }, results: Record<string, unknown>): unknown {
  if (!(ref.$ref in results)) throw new Error(`no step ${ref.$ref} ran before`);
  const source = results[ref.$ref];
  const found = ref.where ? matching(source, ref.where) : isObject(source) ? source : undefined;
  const value = found?.[ref.take];
  if (value === undefined) throw new Error(`${ref.$ref} has no ${ref.take} where ${JSON.stringify(ref.where ?? {})}`);
  return value;
}

/** `value` with every `$ref` written as the value it names in the earlier `results` (by step id, parsed). */
export function resolved(value: unknown, results: Record<string, unknown>): unknown {
  if (isRef(value)) return lookUp(value, results);
  if (Array.isArray(value)) return value.map((item) => resolved(item, results));
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolved(item, results)]));
  return value;
}

function refsOf(value: unknown): string[] {
  if (isRef(value)) return [value.$ref];
  if (Array.isArray(value)) return value.flatMap(refsOf);
  if (isObject(value)) return Object.values(value).flatMap(refsOf);
  return [];
}

const parsed = (content: string): unknown => {
  try {
    return JSON.parse(content) as unknown;
  } catch {
    return content;
  }
};

/** The batches of `steps`: consecutive steps go together until one needs the result of a step of the same batch. */
function batchesOf(steps: ToolStep[]): { start: number; steps: ToolStep[] }[] {
  const batches: { start: number; steps: ToolStep[] }[] = [];
  let current: { start: number; steps: ToolStep[] } = { start: 0, steps: [] };
  steps.forEach((step, index) => {
    const pending = new Set(current.steps.map((earlier) => earlier.id).filter(Boolean));
    if (refsOf(step.arguments).some((id) => pending.has(id))) {
      batches.push(current);
      current = { start: index, steps: [] };
    }
    current.steps.push(step);
  });
  if (current.steps.length) batches.push(current);
  return batches;
}

/** Runs `steps` batch by batch with `execute`, writing earlier results into later steps; stops at the first step that
 *  did not end `ok`, or whose values could not be written in. */
export function runSteps(steps: ToolStep[], execute: Executor): StepsRun {
  const results: StepRun[] = [];
  const byId: Record<string, unknown> = {};
  for (const batch of batchesOf(steps)) {
    const ready: ToolStep[] = [];
    for (const [offset, step] of batch.steps.entries()) {
      try {
        ready.push({ ...step, arguments: resolved(step.arguments, byId) as Raw });
      } catch (error) {
        return { results, failed: { step: batch.start + offset + 1, tool: step.tool, why: (error as Error).message } };
      }
    }
    for (const [offset, result] of execute(ready).entries()) {
      results.push(result);
      const step = ready[offset];
      if (result.outcome !== 'ok') return { results, failed: { step: batch.start + offset + 1, tool: step.tool, why: `${result.outcome} ${result.code}: ${result.content.slice(0, 300)}` } };
      if (step.id) byId[step.id] = parsed(result.content);
    }
  }
  return { results, failed: null };
}

/** Runs every one of `steps`, also after one that failed; one that needs the result of a failed one is `not_run`. */
export function runEveryStep(steps: ToolStep[], execute: Executor): StepRun[] {
  const results: StepRun[] = [];
  const byId: Record<string, unknown> = {};
  for (const batch of batchesOf(steps)) {
    const ready: { step: ToolStep; at: number }[] = [];
    batch.steps.forEach((step, offset) => {
      const at = batch.start + offset;
      try {
        ready.push({ at, step: { ...step, arguments: resolved(step.arguments, byId) as Raw } });
      } catch (error) {
        results[at] = { tool: step.tool, outcome: 'not_run', code: (error as Error).message, content: '' };
      }
    });
    if (!ready.length) continue;
    const ran = execute(ready.map(({ step }) => step));
    ready.forEach(({ step, at }, index) => {
      results[at] = ran[index];
      if (step.id && ran[index].outcome === 'ok') byId[step.id] = parsed(ran[index].content);
    });
  }
  return results;
}

/**
 * The Hub's side (`manage.py shell --hub <hub> -c`): the steps of `QA_GOLDEN_FILE` as the owner of `QA_GOLDEN_HUB`, in the language of
 * the scenario. `setup`: each one by the tool runner; one that comes from outside, by the platform's own operation behind
 * its public door, which nobody of the business may call, each from a visitor of its own so the limits of a public page
 * never count two together. `golden`: each one as a call the model made, by the tool runner.
 * A golden path stops at the first step that raises. It prints one line of JSON, what each step answered.
 */
export const GOLDEN_PY = `
import json, os, uuid
from base.models import Membership
from base.permissions import access_for
from live import assistant as shared
from live.context import OperationContext, Scope
from live.operations import get as get_operation

scope = Scope("host", os.environ["QA_GOLDEN_HUB"])
member = Membership.objects.filter(host=os.environ["QA_GOLDEN_HUB"], role=Membership.Role.OWNER).select_related("user").first()
if member is None:
    raise SystemExit("the steps run as the owner of the business, who has not signed in to it yet")
owner = member.user
ctx = OperationContext(scope=scope, actor=owner, permissions=access_for(owner, scope), language=os.environ["QA_GOLDEN_LANGUAGE"])


def from_outside(step, language):
    visitor = OperationContext(scope=scope, actor="qa-" + uuid.uuid4().hex, permissions=frozenset({"*"}), language=language)
    try:
        op = get_operation(step["tool"])
        out = op(visitor, op.input.model_validate(step["arguments"]))
    except Exception as exc:
        return {"outcome": "exception", "code": type(exc).__name__, "content": str(exc)[:2000]}
    return {"outcome": "ok", "code": "", "content": out.model_dump_json()}

def by_runner(step):
    if step.get("outside"):
        return {"tool": step["tool"], **from_outside(step, ctx.language)}
    outcome = shared.run_tool(ctx, get_operation(step["tool"]), json.dumps(step["arguments"]))
    return {"tool": step["tool"], "outcome": outcome.outcome, "code": outcome.code, "content": outcome.content}


with open(os.environ["QA_GOLDEN_FILE"], encoding="utf-8") as handle:
    steps = json.load(handle)
golden = os.environ["QA_GOLDEN_MODE"] == "golden"
results = []
for step in steps:
    try:
        results.append(by_runner(step))
    except Exception as exc:
        results.append({"tool": step["tool"], "outcome": "exception", "code": type(exc).__name__, "content": str(exc)[:2000]})
        if golden:
            break
print(json.dumps(results))
`;

/** How a batch runs from the Hub's checkout, in the business `hub` (`a` unless given): its steps in `file`, as the setup or
 *  as the golden path. */
export function goldenCommand(
  batch: { file: string; mode: 'setup' | 'golden'; language: string; hub?: string },
  env: Record<string, string | undefined>,
): ShellCommand {
  const hub = batch.hub ?? 'a';
  const extra = { QA_GOLDEN_FILE: batch.file, QA_GOLDEN_MODE: batch.mode, QA_GOLDEN_LANGUAGE: batch.language, QA_GOLDEN_HUB: hub };
  return hubShellCommand(GOLDEN_PY, env, extra, hub);
}

/** What each step answered, from the shell's last line; anything else is the shell's failure, quoted. */
export function parseStepResults(output: string): StepRun[] {
  const last = output.trim().split('\n').at(-1) ?? '';
  try {
    return JSON.parse(last) as StepRun[];
  } catch {
    throw new Error(`the steps' shell did not answer a list: ${last.slice(0, 300)}`);
  }
}
