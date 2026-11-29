// Types of apps/flow/schemas/questions.py for the SDK; what they follow, in ./fields.d.ts.
import type { AssistantField } from '@erplora/ui/components';
import type { QuestionRole, RunStatus } from './fields';

/** A question an automation asked and waits on (FLOW-F29), as «Waiting for your answer» shows it. */
export interface QuestionOut {
  id: string;
  flow_id: string;
  flow_name: string;
  run_id: string;
  title: string;
  details: string;
  role: QuestionRole;
  on_no: 'stop' | 'continue';
  on_timeout: 'no' | 'stop' | 'continue';
  expires_at: string;
  created_at: string;
  /** What the change the assistant wants (FLOW-F38) does, as the History names it, in the language of whoever asks
   *  («Cancel a reservation»); '' for a question an «Ask someone first» step asks. */
  action: string;
  /** The data of the change the assistant wants (FLOW-F38), as its card in the chat says them, read for whoever
   *  asks (BASE-F97 step 2); none for a question an «Ask someone first» step asks. */
  fields: AssistantField[];
}
export interface QuestionPageOut {
  rows: QuestionOut[];
}
export interface QuestionRefIn {
  id: string;
}
export interface AnswerIn extends QuestionRefIn {
  approve: boolean;
  note?: string;
}
export interface AnsweredOut {
  id: string;
  run_id: string;
  status: RunStatus;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.question.list': { input: Record<string, never>; output: QuestionPageOut };
    'flow.question.get': { input: QuestionRefIn; output: QuestionOut };
    'flow.question.answer': { input: AnswerIn; output: AnsweredOut };
  }
}
