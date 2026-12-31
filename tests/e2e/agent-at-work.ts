// The agent of the business `a` for the specs of an automation's «Ask the assistant» step and of WhatsApp's automatic
// answers, which are its work: on erplora.com, the model it answers with (the e2e's provider, which the stack's seed gives
// only the assistant), replies in the plan; in the Hub, the same replies in `a`'s photo and the agent
// assigned to Automations.
import { saasSql } from './assistant-real';
import { psql } from './psql';

export const REPLIES = 1000;

/** `a`'s plan includes the agent, on erplora.com and in the Hub, which can answer. */
export function agentInThePlan(): void {
  saasSql(
    "update assistant_airoutingpolicy set active_model_id = (select active_model_id from assistant_airoutingpolicy where slot = 'default') where slot = 'agent'; " +
      'insert into assistant_airoutingpolicy (id, slot, active_model_id, updated_at) ' +
      "select gen_random_uuid(), 'agent', active_model_id, now() from assistant_airoutingpolicy where slot = 'default' " +
      "and not exists (select 1 from assistant_airoutingpolicy where slot = 'agent'); " +
      `update hubs_plan set agent_replies_per_month = ${REPLIES} where slug = 'free'`,
  );
  psql(
    "update base_hub set state = jsonb_set(coalesce(state, '{}'), '{plan}', coalesce(state->'plan', '{}') || " +
      `jsonb_build_object('agent_replies_per_month', ${REPLIES})) where slug = 'a'`,
  );
}

/** `a` has the agent, assigned to Automations. Also after something that brings erplora.com's photo of `a` back. */
export function agentAtWork(): void {
  agentInThePlan();
  psql("insert into agent_assignment (id, app, created_at) select gen_random_uuid(), 'flow', now() where not exists (select 1 from agent_assignment where app = 'flow')");
}

/** `a` as it was: no agent assigned, nor replies in its plan. */
export function agentAtRest(): void {
  psql("delete from agent_assignment where app = 'flow'");
  psql("update base_hub set state = state #- '{plan,agent_replies_per_month}' where slug = 'a'");
  saasSql("update hubs_plan set agent_replies_per_month = 0 where slug = 'free'");
}
