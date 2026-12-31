// The business a scenario run uses (`QA_SCENARIOS_HUB`): `a`, or `b`, the stack's other local business of the same
// owner, so two runs share one stack at once, each on its own business and database. Pure, so Vitest proves it
// (assistant-scenario-hub.test.ts).

const LOCAL_HUBS = ['a', 'b'] as const;
export type ScenarioHub = (typeof LOCAL_HUBS)[number];

/** The run's business: `a` unless `QA_SCENARIOS_HUB` names `b`. */
export function scenarioHub(env: Record<string, string | undefined>): ScenarioHub {
  const given = env.QA_SCENARIOS_HUB?.trim() || 'a';
  if (!(LOCAL_HUBS as readonly string[]).includes(given)) {
    throw new Error(`QA_SCENARIOS_HUB is «${given}»: it is ${LOCAL_HUBS.join(' or ')}, the stack's local businesses (tests/e2e/README.md).`);
  }
  return given as ScenarioHub;
}
