// Which of the two modes of the Hub's assistant a scenario run measures: the browser's, whose tools run in the page with
// the API and the session of the person and which is the Hub's only chat, or the server's, whose tools run in the Hub and
// whose code is kept while it exists (`QA_ASSISTANT_MODE`). Each one streams its rounds from its own turn route. Pure, so Vitest proves it (assistant-mode.test.ts).

export const MODES = ['server', 'browser'] as const;
export type AssistantMode = (typeof MODES)[number];

const TURN_PATHS: Record<AssistantMode, string> = { server: '/api/assistant/turn', browser: '/api/assistant/browser/turn' };

/** The mode of the run: the browser's unless `QA_ASSISTANT_MODE` names the server's. */
export function assistantMode(env: Record<string, string | undefined>): AssistantMode {
  const given = env.QA_ASSISTANT_MODE?.trim() || 'browser';
  if (!(MODES as readonly string[]).includes(given)) throw new Error(`QA_ASSISTANT_MODE is «${given}»: it is ${MODES.join(' or ')} (tests/e2e/README.md).`);
  return given as AssistantMode;
}

/** The mode whose turn `url` streams, or null when it is no turn of the assistant. */
export function turnMode(url: string): AssistantMode | null {
  const path = new URL(url).pathname;
  return MODES.find((mode) => path === TURN_PATHS[mode]) ?? null;
}
