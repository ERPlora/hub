// Types of apps/whatsapp_inbox/schemas/agents.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export interface AgentListIn extends PageIn {
  search?: string;
}

export interface AgentOut {
  id: string;
  name: string;
  role: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.agent.list': { input: AgentListIn; output: Page<AgentOut> };
  }
}
