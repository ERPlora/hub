// Types of apps/whatsapp_inbox/schemas/proposals.py for the SDK.

export interface ProposalOut {
  id: string;
  conversation_id: string;
  /** What it does («Cancel an appointment»). */
  action: string;
  /** Whose booking, its day and its hour; empty for whoever may not read it. */
  about: string;
  may_approve: boolean;
  expires_at: string;
  created_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.proposal.list': { input: { conversation_id: string }; output: { rows: ProposalOut[] } };
    'whatsapp_inbox.proposal.answer': { input: { id: string; approve: boolean }; output: { id: string; status: string } };
  }
}
