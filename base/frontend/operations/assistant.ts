// Types of base/schemas/assistant.py for the SDK (`useLive`, `useCommand`, `client.api.call`), written by
// hand: keep them in step with it and with `frontend/generated/operations.json`.

import type { BrowserTurnBody } from '@erplora/ui/components';

/** `base.AssistantReportIn`. */
export interface AssistantReportInput {
  message_id: string;
  reason: 'incorrect' | 'harmful' | 'instructions' | 'other';
  comment?: string;
  question?: string;
  answer: string;
  /** Whether its turn brought pages of the web (the turn's `done.web`); left out when the chat does not know. */
  web?: boolean;
  /** Which assistant gave the answer; the server's when left out. */
  mode?: 'server' | 'browser';
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    // Assistant; its turns are streams the shared panel reads itself (@erplora/ui, Assistant/stream.ts).
    'base.assistant.browser_turn': { input: BrowserTurnBody; output: unknown };
    'base.assistant.report': { input: AssistantReportInput; output: { sent: boolean; duplicate: boolean } };
  }
}
