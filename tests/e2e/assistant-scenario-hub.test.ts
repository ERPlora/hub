// @vitest-environment node
// The business a scenario run uses: `a` unless the run names `b`, the other local business of the stack's owner, so two
// runs can share one stack, each on its own business and database.
import { describe, expect, it } from 'vitest';

import { scenarioHub } from './assistant-scenario-hub';

describe('scenarioHub', () => {
  it('is a unless QA_SCENARIOS_HUB names the other local business', () => {
    expect(scenarioHub({})).toBe('a');
    expect(scenarioHub({ QA_SCENARIOS_HUB: '' })).toBe('a');
    expect(scenarioHub({ QA_SCENARIOS_HUB: ' b ' })).toBe('b');
    expect(scenarioHub({ QA_SCENARIOS_HUB: 'a' })).toBe('a');
  });

  it('stops a run that names a business the stack does not have, saying which it has', () => {
    expect(() => scenarioHub({ QA_SCENARIOS_HUB: 'c' })).toThrow(/QA_SCENARIOS_HUB.*a or b/);
  });
});
