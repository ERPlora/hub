// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseAssistantFieldOut {
  /** The datum's name in the operation. */
  name: string;
  /** How the screens call it, in the person's language. */
  label: string;
  /** How the card shows its value. */
  kind: 'text' | 'money' | 'bool' | 'list' | 'object' | 'empty';
  /** Its value, said in words or as sent. */
  value: unknown;
  /** Its label is the title its app wrote (a check, a table): the card calls it so over its own word for a datum it knows by its name. */
  titled: boolean;
  /** An amount its app declares signed (a difference): written with its sign, «+» over. */
  signed: boolean;
  /** A list whose every item the server said in words (a record by its name, a moment, a value by its label, an amount): the card says its items; without it, how many it carries. */
  named: boolean;
  /** A value of a closed list («Light», «50 m»): the card says it by the name of its datum, also first. */
  choice: boolean;
  /** A colour as #RRGGBB its schema declares: the card paints its swatch beside the code. */
  colour: boolean;
  /** The currency of an amount of a preview, as its read answers it (an invoice's); none = the business's, the card's own. */
  money: BaseAssistantMoneyOut | null;
}

export interface BaseAssistantMoneyOut {
  /** ISO 4217 code. */
  currency: string;
  /** Decimals of its amounts, which come in the smallest unit. */
  decimals: number;
}

export interface AnswerIn {
  /** The question's id, from `flow.question.list`. */
  id: string;
  /** true: yes, the automation goes on; false: no, it does what its step says. */
  approve: boolean;
  /** A note for the history, optional. */
  note?: string;
}

export interface AnsweredOut {
  /** The question's id. */
  id: string;
  /** The id of the run that waited on it. */
  run_id: string;
  /** How its run is after the answer. */
  status: 'running' | 'waiting' | 'calling' | 'asking' | 'succeeded' | 'stopped' | 'failed' | 'cancelled';
}

export interface AskStep {
  /** The step's id; later steps read `steps.<id>.approved`, `.expired`, `.note` and `.answered_by`. */
  id: string;
  /** Ask someone first: the run waits for a person's yes or no. */
  kind: 'ask';
  /** The question, with `{{…}}` data filled in when it is asked. */
  title: string;
  /** More words under the question, with `{{…}}` data. */
  details: string;
  /** Who answers: '' whoever runs the business, `manager` or `employee` (they always can too). */
  role: '' | 'manager' | 'employee';
  /** How long to wait for the answer: 1 hour to 30 days. */
  hours: number;
  /** A no: `stop` the run here or `continue`. */
  on_no: 'stop' | 'continue';
  /** Nobody answered in time: `no` (what a no does), `stop` or `continue`. */
  on_timeout: 'no' | 'stop' | 'continue';
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
}

export interface AskStepGiven {
  /** The step's id; later steps read `steps.<id>.approved`, `.expired`, `.note` and `.answered_by`. */
  id: string;
  /** Ask someone first: the run waits for a person's yes or no. */
  kind: 'ask';
  /** The question, with `{{…}}` data filled in when it is asked. */
  title: string;
  /** More words under the question, with `{{…}}` data. */
  details?: string;
  /** Who answers: '' whoever runs the business, `manager` or `employee` (they always can too). */
  role?: '' | 'manager' | 'employee';
  /** How long to wait for the answer: 1 hour to 30 days. */
  hours?: number;
  /** A no: `stop` the run here or `continue`. */
  on_no?: 'stop' | 'continue';
  /** Nobody answered in time: `no` (what a no does), `stop` or `continue`. */
  on_timeout?: 'no' | 'stop' | 'continue';
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
}

export interface AssistantStep {
  /** The step's id; later steps read `steps.<id>.text` (what the assistant answered) and, when a change waited for a person, `.approved`, `.note` and `.answered_by`. */
  id: string;
  /** Ask the agent: with nobody in front, it does the task with the reads and actions the step names and the automation was granted. */
  kind: 'assistant';
  /** What it is asked to do, with `{{…}}` data filled in when it runs. */
  prompt: string;
  /** The reads and actions it may use, by name: each one is a permission of the automation. */
  tools: string[];
  /** Data a tool always gets, fixed by the automation: `{tool: {input: value}}`, a tool of `tools` and an input of that tool, each value as in a step's `params` (a literal, a path such as `steps.s1.id` or text with `{{…}}`), filled in when it runs. The assistant never sees them and can neither change nor leave them out: what it sends for them is replaced. A tool whose fixed datum is empty when it runs is not used. E.g. `{"reservation.reservation.cancel": {"on_behalf_of": "{{steps.s1.id}}"}}`: it only cancels on behalf of the customer an earlier step read. */
  pinned?: Record<string, Record<string, unknown>> | null;
  /** `ask`: a change it wants waits in «Waiting for your answer» for a yes; `auto`: it makes it on its own, as the automation. A read never waits. */
  mode: 'ask' | 'auto';
  /** With `ask`: tells whoever asked for a change, once per change, that it waits for a person's yes. */
  waiting?: WaitingNotice | null;
  /** More data it hands over beside its answer, `{name: what to write in it}`: later steps read `steps.<id>.<name>`, a text, empty when it writes nothing. */
  also?: Record<string, string> | null;
  /** Most times it may answer before it must be done: 1 to 10. */
  max_rounds: number;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
}

export interface AssistantStepGiven {
  /** The step's id; later steps read `steps.<id>.text` (what the assistant answered) and, when a change waited for a person, `.approved`, `.note` and `.answered_by`. */
  id: string;
  /** Ask the agent: with nobody in front, it does the task with the reads and actions the step names and the automation was granted. */
  kind: 'assistant';
  /** What it is asked to do, with `{{…}}` data filled in when it runs. */
  prompt: string;
  /** The reads and actions it may use, by name: each one is a permission of the automation. */
  tools?: string[];
  /** Data a tool always gets, fixed by the automation: `{tool: {input: value}}`, a tool of `tools` and an input of that tool, each value as in a step's `params` (a literal, a path such as `steps.s1.id` or text with `{{…}}`), filled in when it runs. The assistant never sees them and can neither change nor leave them out: what it sends for them is replaced. A tool whose fixed datum is empty when it runs is not used. E.g. `{"reservation.reservation.cancel": {"on_behalf_of": "{{steps.s1.id}}"}}`: it only cancels on behalf of the customer an earlier step read. */
  pinned?: Record<string, Record<string, unknown>> | null;
  /** `ask`: a change it wants waits in «Waiting for your answer» for a yes; `auto`: it makes it on its own, as the automation. A read never waits. */
  mode?: 'ask' | 'auto';
  /** With `ask`: tells whoever asked for a change, once per change, that it waits for a person's yes. */
  waiting?: WaitingNoticeGiven | null;
  /** More data it hands over beside its answer, `{name: what to write in it}`: later steps read `steps.<id>.<name>`, a text, empty when it writes nothing. */
  also?: Record<string, string> | null;
  /** Most times it may answer before it must be done: 1 to 10. */
  max_rounds?: number;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
}

export interface AtTrigger {
  /** Once, at a date and time. */
  kind: 'at';
  /** When, as an ISO date and time with its offset. */
  at: string;
}

export interface BuiltRecipeIn {
  /** The ready-made automation an app brings, as `<app>/<id>` («appointment/customer_cancelled»): `flow.recipe.list` gives them. */
  recipe: string;
}

export interface CatalogActionOut {
  /** The action's or the read's name (`task.task.create`). */
  name: string;
  /** `command`: an action that changes something; `query`: a read. */
  kind: 'command' | 'query';
  /** The app it belongs to, by its id. */
  app: string;
  /** That app's name, in the reader's language. */
  app_name: string;
  /** What it does. */
  description: string;
  /** The data it takes, one each. */
  fields: FieldOut[];
  /** What a step of it leaves for the later ones, by its path below the step (`steps.<id>.<path>`): its fields, each object among them followed by what it holds (`item`, `item.unit_price`), never what is inside a list; and a read's `found` and `count`. */
  outputs: string[];
  /** The `outputs` that only take the values of a list, by name (`priority`), each value as it is compared (`high`) with its words. */
  output_choices: Record<string, EventChoiceOut[]>;
  /** The `outputs` that are a yes or a no (`is_active`), compared with `true` or `false`. */
  yes_no: string[];
  /** Whether an «Ask the agent» step may use it. */
  assistant: boolean;
  /** Whether it needs a person's yes first: only an «Ask the agent» step with «Ask me first» may use it. */
  ask_first: boolean;
}

export interface CatalogAppOut {
  /** The app's id. */
  app: string;
  /** Its name, in the reader's language. */
  app_name: string;
}

export interface CatalogEventOut {
  /** The event's name (`sale.sale.completed`). */
  name: string;
  /** The app it happens in, by its id. */
  app: string;
  /** That app's name, in the reader's language. */
  app_name: string;
  /** The data it brings that only take the values of a list, by name (`direction`), each value as it is compared (`inbound`) with its words. */
  choices: Record<string, EventChoiceOut[]>;
  /** Of an event read by its name (`names`), the data it brought the last time it happened here or, when it has not happened yet, the data its app sends, by path (`input.difference`), each with its name on the screens and what it is; empty when it brings nothing. */
  data: Record<string, EventDatumOut> | null;
}

export interface CatalogIn {
  /** Every event and action of these apps, by their id (`task`, `cash_register`). */
  apps?: string[] | null;
  /** These events and actions, by name (`cash_register.session.closed`, `task.task.create`). */
  names?: string[] | null;
  /** The events and only the names of the actions (`action_names`), to choose which to read whole by `names`. */
  only_names?: boolean;
}

export interface CatalogOut {
  /** The events an automation can start on, by app and name. */
  events: CatalogEventOut[];
  /** The actions and reads an automation can be granted, whole, by app and name; empty with `only_names`. */
  actions: CatalogActionOut[];
  /** With `only_names`, the actions and reads by name alone. */
  action_names: string[];
  /** The installed apps that are off in this business, which a saved automation may still name. */
  off_apps: CatalogAppOut[];
  /** How a yes and a no are written, in lower case and in every language of the Hub (`true`, `sí`, `si`, `no`), each with the value a condition typed with it compares with. */
  yes_no_words: Record<string, boolean>;
}

export interface ClauseOut {
  /** The datum compared, by its path (`input.total`). */
  path: string;
  /** How it is compared: eq, neq, in, exists, contains, gt, gte, lt or lte. */
  op: 'eq' | 'neq' | 'in' | 'exists' | 'contains' | 'gt' | 'gte' | 'lt' | 'lte';
  /** What it is compared with. */
  value: unknown;
}

export interface CommandStep {
  /** The step's id; later steps read what it leaves as `steps.<id>.<field>`. */
  id: string;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
  /** The operation of another app, by its name. */
  operation: string;
  /** What the operation receives, each input by its name. */
  params: Record<string, unknown>;
  /** Do something: run an action of another app. */
  kind: 'command';
}

export interface CommandStepGiven {
  /** The step's id; later steps read what it leaves as `steps.<id>.<field>`. */
  id: string;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
  /** The operation of another app, by its name. */
  operation: string;
  /** What the operation receives, each input by its name. */
  params?: Record<string, unknown>;
  /** Do something: run an action of another app. */
  kind: 'command';
}

export interface ConditionStep {
  /** The step's id. */
  id: string;
  /** Only continue if: otherwise the run ends here, without error. */
  kind: 'condition';
  /** Comparisons, all at once: `{path: {operator: value}}` with eq, neq, in, exists, contains, gt, gte, lt or lte; a field that is not there never matches, except with `exists: false`. */
  when: Record<string, Record<string, unknown>>;
}

export interface CreateIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** What the owner reads in the list; empty: the Hub's name for an automation without one, in the person's language. */
  name?: string;
  /** When it starts, by its `kind`. */
  trigger?: EventTriggerGiven | ScheduleTriggerGiven | AtTrigger | ManualTrigger;
  /** What it does, in order, each step by its `kind`. Every step but a condition may carry `run_if` («Only if…», comparisons as in a condition's `when`): when they do not all hold, the step is skipped (later steps read `steps.<id>.skipped`) and the run goes on. A step that runs something (an action, a read, a call or the assistant) may carry `on_error`: `stop` (none: the run stops with its reason) or `continue` (the failure is written in the step, later steps read `steps.<id>.failed` and `steps.<id>.error_code`, and the run goes on). A value in `params` is a literal, a path that keeps its type (`input.customer_id`) or text with `{{input.name}}` inside. Money is in cents. */
  steps?: (CommandStepGiven | QueryStepGiven | ConditionStep | DelayStepGiven | HttpStepGiven | AskStepGiven | AssistantStepGiven)[];
  /** The assistant's draft it is created from: it is marked as used in the same step. */
  draft_id?: string | null;
}

export interface DelayStep {
  /** The step's id. */
  id: string;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** Wait, counted from the previous step. */
  kind: 'delay';
  /** How long, in seconds: a minute (60) to 30 days (2592000). */
  seconds: number;
}

export interface DelayStepGiven {
  /** The step's id. */
  id: string;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** Wait, counted from the previous step. */
  kind: 'delay';
  /** How long, in seconds: a minute (60) to 30 days (2592000). */
  seconds: number;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface DraftDefinitionIn {
  /** When it starts, by its `kind`; none: only by hand. */
  trigger: EventTrigger | ScheduleTrigger | AtTrigger | ManualTrigger | null;
  /** One to eight steps of kind command, condition or delay (never a query). What it does, in order, each step by its `kind`. Every step but a condition may carry `run_if` («Only if…», comparisons as in a condition's `when`): when they do not all hold, the step is skipped (later steps read `steps.<id>.skipped`) and the run goes on. A step that runs something (an action, a read, a call or the assistant) may carry `on_error`: `stop` (none: the run stops with its reason) or `continue` (the failure is written in the step, later steps read `steps.<id>.failed` and `steps.<id>.error_code`, and the run goes on). A value in `params` is a literal, a path that keeps its type (`input.customer_id`) or text with `{{input.name}}` inside. Money is in cents. */
  steps: (CommandStep | ConditionStep | DelayStep)[];
}

export interface DraftDefinitionInGiven {
  /** When it starts, by its `kind`; none: only by hand. */
  trigger?: EventTriggerGiven | ScheduleTriggerGiven | AtTrigger | ManualTrigger | null;
  /** One to eight steps of kind command, condition or delay (never a query). What it does, in order, each step by its `kind`. Every step but a condition may carry `run_if` («Only if…», comparisons as in a condition's `when`): when they do not all hold, the step is skipped (later steps read `steps.<id>.skipped`) and the run goes on. A step that runs something (an action, a read, a call or the assistant) may carry `on_error`: `stop` (none: the run stops with its reason) or `continue` (the failure is written in the step, later steps read `steps.<id>.failed` and `steps.<id>.error_code`, and the run goes on). A value in `params` is a literal, a path that keeps its type (`input.customer_id`) or text with `{{input.name}}` inside. Money is in cents. */
  steps: (CommandStepGiven | ConditionStep | DelayStepGiven)[];
}

export interface DraftListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
}

export interface DraftOut {
  /** The draft's id. */
  id: string;
  /** The name proposed for the automation. */
  name: string;
  /** The proposed automation: its `trigger` and its `steps`, as an automation writes them. */
  definition: DraftDefinitionIn;
  /** The doubts noted in it, one sentence each, each datum by its name on the screens. */
  notes: string[];
  /** `pending`: waiting for review; `used`: an automation was created from it; `dismissed`: discarded. */
  status: 'pending' | 'used' | 'dismissed';
  /** The automation created from it; empty until it is used. */
  flow_id: string | null;
  /** When it was proposed. ISO 8601 date and time, in UTC. */
  created_at: string;
  /** Who proposed it: a person's or an API key's name; empty or the platform's own mark when no person did it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
}

export interface DraftProposeIn {
  /** What the owner reads in their list, in their language and words («Call who did not come»). */
  name: string;
  /** The draft: LINEAR, a condition that does not hold ends the run; no branch, loop or else. */
  definition: DraftDefinitionInGiven;
  /** What you could not work out, one short sentence each, in the owner's language. */
  notes?: string[];
}

export interface DraftRefIn {
  /** The draft's id. */
  id: string;
}

/** The automation to copy: the same attempt sent again answers the copy it made. */
export interface DuplicateIn {
  /** The automation's id. Give it, or its name in `flow`. */
  id?: string | null;
  /** The automation's name, or part of it, when the id is not known («welcome», «cash close»). */
  flow?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface EnabledIn {
  /** The automation's id. Give it, or its name in `flow`. */
  id?: string | null;
  /** The automation's name, or part of it, when the id is not known («welcome», «cash close»). */
  flow?: string | null;
  /** true: turn it on; false: pause it. */
  enabled: boolean;
}

export interface EventChoiceOut {
  /** The value as it is compared (`inbound`). */
  value: string | number;
  /** Its words, in the reader's language. */
  label: string;
}

export interface EventDatumOut {
  /** Its name on the screens, in the reader's language. */
  name: string;
  /** What it is: an `amount` is in cents; a `choice` takes the values of a list; `empty` came with no value; none when the event has not happened here yet and its app does not declare it. */
  kind: 'amount' | 'choice' | 'yes_no' | 'date' | 'time' | 'date_time' | 'number' | 'id' | 'text' | 'empty' | null;
}

export interface EventTrigger {
  /** Something happens in the business. */
  kind: 'event';
  /** The event's name (`sale.sale.completed`). */
  event: string;
  /** «Only when…»: comparisons on what the event brings (`input.…`), as in a condition's `when`. */
  filter: Record<string, Record<string, unknown>>;
}

export interface EventTriggerGiven {
  /** Something happens in the business. */
  kind: 'event';
  /** The event's name (`sale.sale.completed`). */
  event: string;
  /** «Only when…»: comparisons on what the event brings (`input.…`), as in a condition's `when`. */
  filter?: Record<string, Record<string, unknown>>;
}

export interface FieldOut {
  /** The datum's name, as a step's `params` writes it. */
  name: string;
  /** What it takes: a JSON type (`string`, `integer`, `array`), a format (`uuid`, `date`, `date-time`, `time`) or `choice`. */
  type: string;
  /** Whether the action needs it. */
  required: boolean;
  /** What the datum is, as the action describes it. */
  description: string;
  /** For a `choice`, the values it takes; empty otherwise. */
  choices: string[];
  /** The datum that takes by its id the record this one says in words: the action takes it either way, never both (`assigned_to_id` for `assignee`, `id` for `task`). */
  by_id: string | null;
  /** Of an `array`, what each of its values is: it always takes a list, also for one value. */
  item: ItemOut | null;
}

/** What its app fixes today on an automation built from one of its recipes, which is not taken off from the automation: the data its «Only when…» has a condition on while it starts on ``event``, and, by step id and tool, the fixed data of its «Ask the agent» steps. Another value of the owner's goes; leaving one out is refused (``flow.recipe_fixed``). */
export interface FixedByAppOut {
  /** The app whose recipe it was built from, by its id (`appointment`). */
  app: string;
  /** That app's name, in the reader's language. */
  app_name: string;
  /** The event its recipe starts on. */
  event: string;
  /** The paths of what the event brings that its «Only when…» keeps a condition on. */
  filter: string[];
  /** By step id and then by action, the data its AI steps keep fixed. */
  pinned: Record<string, Record<string, string[]>>;
}

export interface FlowListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Words of its name, or of the event that starts it or the actions it runs as the screens say them in the person's language; their internal names find nothing. */
  search?: string | null;
  /** true: only the ones that are on; false: only the paused ones. */
  enabled?: boolean | null;
  /** Keep the ones that start this way: event, schedule, at or manual. */
  trigger_kind?: 'event' | 'schedule' | 'at' | 'manual' | null;
  /** `-updated_at`: the last touched first; `name`: by name. */
  sort?: '-updated_at' | 'updated_at' | 'name' | '-name';
}

export interface FlowOut {
  /** The automation's id. */
  id: string;
  /** Its name, as the list shows it. */
  name: string;
  /** true: it is on; false: it is paused. */
  enabled: boolean;
  /** When it starts, by its `kind`: event, schedule, at or manual. */
  trigger: EventTrigger | ScheduleTrigger | AtTrigger | ManualTrigger;
  /** When it starts, in the reader's words, as its row says it under its name: «When a sale is charged», «Every Friday at 6:00 PM», «Once, on Nov 2, 2026, 10:00 AM». */
  trigger_label: string;
  /** What it does, in order, each step by its `kind`. */
  steps: (CommandStep | QueryStep | ConditionStep | DelayStep | HttpStep | AskStep | AssistantStep)[];
  /** The actions and reads it may run, by name. */
  grants: string[];
  /** The actions and reads its steps run, by name. */
  required_grants: string[];
  /** Of those its steps run, the ones it may not run yet; while any is missing it does nothing. */
  missing_grants: string[];
  /** As its row says it: paused when off; unfinished when on without every permission it asks for, so it does nothing yet; otherwise active. */
  state: 'active' | 'paused' | 'unfinished';
  /** Goes up by one each time its trigger or its steps change; a run goes on with the one it started with. */
  version: number;
  /** When a schedule or a date next starts it; empty for the others and when paused. ISO 8601 date and time, in UTC. */
  next_fire_at: string | null;
  /** When it was created. ISO 8601 date and time, in UTC. */
  created_at: string;
  /** When it last changed. ISO 8601 date and time, in UTC. */
  updated_at: string;
  /** Who created it: a person's or an API key's name; empty or the platform's own mark when no person did it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** Who changed it last: a person's or an API key's name; empty or the platform's own mark when no person did it. */
  updated_by: string;
  /** No person did it (updated_by): the platform (the system, an automation, a recovery). */
  updated_by_platform: boolean;
  /** Its latest run; empty when it never ran. */
  last_run: LastRunOut | null;
  /** What its app keeps fixed, when it was built from a recipe; empty otherwise. */
  fixed_by_app: FixedByAppOut | null;
  /** The id of the gallery card it was created with; empty for the rest. */
  gallery_card: string;
}

export interface FlowRefIn {
  /** The automation's id. Give it, or its name in `flow`. */
  id?: string | null;
  /** The automation's name, or part of it, when the id is not known («welcome», «cash close»). */
  flow?: string | null;
}

export interface GrantIn {
  /** The automation's id. Give it, or its name in `flow`. */
  id?: string | null;
  /** The automation's name, or part of it, when the id is not known («welcome», «cash close»). */
  flow?: string | null;
  /** The whole list of actions and reads it may run, by name; what is not here is withdrawn. */
  operations: string[];
}

export interface HttpStep {
  /** The step's id; later steps read `steps.<id>.status` and `steps.<id>.body`. */
  id: string;
  /** Call another system: an https request, after the step's permission. */
  kind: 'http';
  /** The HTTP method. */
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** The address: https:// and its host written by hand; `{{…}}` data only in the path or the query (percent-encoded). Its origin is the permission it asks for (`http:https://host`). */
  url: string;
  /** Headers to send; a value may read `{{secret.NAME}}` and `{{run.idempotency_key}}`. A key, token or password never goes in as it is, where whoever opens the automation would read it, and you never keep one: the person saves it in «Secrets», on the screen of this step, and the value names it (`Bearer {{secret.SHOP_KEY}}`); `flow.secret.list` says which are saved, so ask which one to use. */
  headers: Record<string, string>;
  /** What to send, as text (a datum inserted in a JSON body is JSON-escaped). */
  body: string;
  /** Seconds to wait for the answer, 1 to 30. */
  timeout: number;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
}

export interface HttpStepGiven {
  /** The step's id; later steps read `steps.<id>.status` and `steps.<id>.body`. */
  id: string;
  /** Call another system: an https request, after the step's permission. */
  kind: 'http';
  /** The HTTP method. */
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** The address: https:// and its host written by hand; `{{…}}` data only in the path or the query (percent-encoded). Its origin is the permission it asks for (`http:https://host`). */
  url: string;
  /** Headers to send; a value may read `{{secret.NAME}}` and `{{run.idempotency_key}}`. A key, token or password never goes in as it is, where whoever opens the automation would read it, and you never keep one: the person saves it in «Secrets», on the screen of this step, and the value names it (`Bearer {{secret.SHOP_KEY}}`); `flow.secret.list` says which are saved, so ask which one to use. */
  headers?: Record<string, string>;
  /** What to send, as text (a datum inserted in a JSON body is JSON-escaped). */
  body?: string;
  /** Seconds to wait for the answer, 1 to 30. */
  timeout?: number;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
}

export interface ItemOut {
  /** What each value is: a JSON type, a format (`uuid`, `date`) or `choice`. */
  type: string;
  /** For a `choice`, the values it takes; empty otherwise. */
  choices: string[];
  /** Each value is a record: the datum that says it in words (`service`). */
  words: string | null;
  /** Of that record, the datum that takes it by its id (`service_id`). */
  by_id: string | null;
}

export interface LastRunOut {
  /** The run's id. */
  id: string;
  /** How it is: `running`; `waiting` (on a wait); `calling` (another system); `asking` (waits for an answer); `succeeded`; `stopped` (by a condition); `failed` (stopped by an error); `cancelled`. */
  status: 'running' | 'waiting' | 'calling' | 'asking' | 'succeeded' | 'stopped' | 'failed' | 'cancelled';
  /** When it started. ISO 8601 date and time, in UTC. */
  started_at: string;
}

/** One entry of a run's log: what a step did. Only what its outcome has to say comes with it. */
export interface LogEntryOut {
  /** The step's id. */
  step: string;
  /** The step's kind. */
  kind: 'command' | 'query' | 'condition' | 'delay' | 'http' | 'ask' | 'assistant';
  /** The action or read it ran, by name. */
  operation?: string | null;
  /** What happened at the step. */
  outcome: 'done' | 'found' | 'not_found' | 'passed' | 'stopped' | 'waiting' | 'waited' | 'failed' | 'resumed' | 'skipped' | 'calling' | 'called' | 'asking' | 'answered' | 'expired' | 'thinking' | 'assistant_used' | 'assistant_answered' | 'assistant_proposed' | 'assistant_pinned_empty';
  /** Whether what the assistant used went well (`assistant_used`). */
  ok?: boolean | null;
  /** The fixed data that were empty, so the action was not used (`assistant_pinned_empty`). */
  fields?: string[] | null;
  /** What the assistant answered (`assistant_answered`). */
  text?: string | null;
  /** Who was asked (`asking`); empty: whoever runs the business. */
  role?: '' | 'manager' | 'employee' | null;
  /** The answer, yes or no (`answered`). */
  approved?: boolean | null;
  /** The note of who answered (`answered`). */
  note?: string | null;
  /** The system it called (`calling`, `called`). */
  host?: string | null;
  /** The HTTP status the call answered (`called`). */
  status?: number | null;
  /** true: it failed and the run went on (`failed`). */
  continued?: boolean | null;
  /** When. ISO 8601 date and time, in UTC. */
  at: string;
  /** Who resumed it (`resumed`) or answered it (`answered`). */
  by?: string | null;
  /** How many rows the read found (`found`). */
  count?: number | null;
  /** How long the wait is, in seconds (`waiting`, `waited`). */
  seconds?: number | null;
  /** Until when it waits. ISO 8601 date and time, in UTC. */
  until?: string | null;
  /** The comparisons that did not hold (`stopped`, `skipped`). */
  failed?: ClauseOut[] | null;
  /** Why it failed (`failed`). */
  error?: LogErrorOut | null;
}

export interface LogErrorOut {
  /** The code of the error (`flow.not_allowed`). */
  code: string;
  /** Its reason, in the caller's language. */
  message: string;
  /** What is wrong with each datum, by its name, when it says so. */
  fields?: Record<string, string> | null;
  /** What the other side answered, as it came, when it did. */
  technical?: string | null;
}

export interface ManualTrigger {
  /** Only when somebody runs it. */
  kind: 'manual';
}

export interface Page_DraftOut_ {
  /** The rows of this page. */
  rows: DraftOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows were asked for. */
  limit: number;
  /** How many rows were skipped before this page. */
  offset: number;
}

export interface Page_FlowOut_ {
  /** The rows of this page. */
  rows: FlowOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows were asked for. */
  limit: number;
  /** How many rows were skipped before this page. */
  offset: number;
}

export interface PendingCountOut {
  /** How many questions wait for this person's answer. */
  count: number;
  /** When the first of them expires; empty when there is none. */
  earliest: string | null;
}

export interface PinnedOut {
  /** The tool the step fixes it for, by name. */
  tool: string;
  /** The datum of that tool it fixes. */
  field: string;
  /** What it would be in this trial, as the card of the change says it, read as whoever tries it: a record by its name, never by its id. Null when empty, unknown, or a record they may not read (the card leaves it out). */
  said: BaseAssistantFieldOut | null;
  /** `filled`; `empty`: its tool would not be used; `unknown`: it reads a step that does not run here. */
  state: 'filled' | 'empty' | 'unknown';
}

export interface QueryStep {
  /** The step's id; later steps read what it leaves as `steps.<id>.<field>`. */
  id: string;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
  /** The operation of another app, by its name. */
  operation: string;
  /** What the operation receives, each input by its name. */
  params: Record<string, unknown>;
  /** Look something up: run a read of another app. */
  kind: 'query';
  /** `first`: the first row's fields; `count`: only how many. Both leave found and count. */
  result: 'first' | 'count';
}

export interface QueryStepGiven {
  /** The step's id; later steps read what it leaves as `steps.<id>.<field>`. */
  id: string;
  /** «Only if…»: comparisons as in a condition's `when`. */
  run_if?: Record<string, Record<string, unknown>> | null;
  /** What a failure of this step does: `stop` (none) or `continue`. */
  on_error?: 'stop' | 'continue' | null;
  /** The operation of another app, by its name. */
  operation: string;
  /** What the operation receives, each input by its name. */
  params?: Record<string, unknown>;
  /** Look something up: run a read of another app. */
  kind: 'query';
  /** `first`: the first row's fields; `count`: only how many. Both leave found and count. */
  result?: 'first' | 'count';
}

export interface QuestionNoticeOut {
  /** The question's id. */
  id: string;
  /** When it was asked. */
  at: string;
  /** The automation that asks. */
  flow_name: string;
  /** What it asks; for a change the assistant wants, its action in the reader's language. */
  asks: string;
}

export interface QuestionNoticesIn {
  /** Only the questions asked from this instant on; empty = the last 24 hours. */
  since?: string | null;
  /** How many, the newest first (1 to 100). */
  limit?: number;
}

export interface QuestionNoticesOut {
  /** The questions still waiting, the newest first. */
  rows: QuestionNoticeOut[];
}

export interface QuestionOut {
  /** The question's id. */
  id: string;
  /** The id of the automation that asks. */
  flow_id: string;
  /** The name of the automation that asks. */
  flow_name: string;
  /** The id of the run that waits on the answer. */
  run_id: string;
  /** What it asks. */
  title: string;
  /** What else it says, under the question; may be empty. */
  details: string;
  /** Who it was asked of: '' whoever runs the business, `manager` or `employee`. */
  role: '' | 'manager' | 'employee';
  /** What a no does: `stop` ends the run; `continue` carries it on. */
  on_no: 'stop' | 'continue';
  /** What happens when nobody answers in time: `no` does what a no does; `stop` ends the run; `continue` carries it on. */
  on_timeout: 'no' | 'stop' | 'continue';
  /** Until when it can be answered. ISO 8601 date and time, in UTC. */
  expires_at: string;
  /** When it was asked. ISO 8601 date and time, in UTC. */
  created_at: string;
  /** What the change the assistant wants in this step does, as the History names it, in the language of whoever asks («Cancel a reservation»); '' for a question an «Ask someone first» step asks. */
  action: string;
  /** The data of the assistant's change in this step, as its confirmation card in the chat says them, read for whoever asks: a moment in their language at the business's hour, a record by its name only if they may read it, an amount in cents as `money`; none for a question an «Ask someone first» step asks. */
  fields: BaseAssistantFieldOut[];
}

export interface QuestionPageOut {
  /** The questions waiting, the soonest to expire first, up to 100. */
  rows: QuestionOut[];
}

export interface QuestionRefIn {
  /** The question's id, from `flow.question.list`. */
  id: string;
}

export interface RecipeEnabledOut {
  /** true: it was built now; false: it already existed and was switched on. */
  created: boolean;
  /** The automation, as it is now. */
  flow: FlowOut;
}

export interface RecipeGrantOut {
  /** The action or read it asks permission for, by name. */
  operation: string;
  /** Why it asks for it, in the words of the app that brings it. */
  reason: string;
}

export interface RecipeInstalledOut {
  /** The id of the automation built here from the recipe. */
  flow_id: string;
  /** That automation's name, as the owner may have renamed it. */
  name: string;
  /** true: it is on; false: it is paused. */
  enabled: boolean;
  /** Its app brings a newer version than the one it was built or restored from. */
  outdated: boolean;
  /** The actions and reads its steps run that it may not run yet. */
  missing_grants: string[];
  /** The «Only when…» clauses its app added since the version it was built from; empty: nothing to repair. */
  repair: Record<string, Record<string, unknown>>;
}

export interface RecipeListIn {
  /** How many items of the answer's list to leave out, to read on where a cut answer stopped. */
  offset?: number;
}

export interface RecipeListOut {
  /** The ready-made automations this business can turn on. */
  recipes: RecipeOut[];
  /** The ones it cannot use, each with why. */
  set_aside: RecipeSetAsideOut[];
}

export interface RecipeOut {
  /** `<app>/<id>`: what `flow.recipe.enable` and the others take. */
  ref: string;
  /** The app that brings it, by its id. */
  app: string;
  /** That app's name, in the reader's language. */
  app_name: string;
  /** That app's icon, as an Iconify name. */
  icon: string;
  /** Its id within that app. */
  id: string;
  /** Its name, in the reader's language. */
  name: string;
  /** What it does, in one sentence. */
  summary: string;
  /** More on when it starts and what it does. */
  description: string;
  /** When it starts, by its `kind`, as an automation writes it. */
  trigger: EventTrigger | ScheduleTrigger | AtTrigger | ManualTrigger;
  /** What it does, in order, as an automation writes its steps. */
  steps: (CommandStep | QueryStep | ConditionStep | DelayStep | HttpStep | AskStep | AssistantStep)[];
  /** The permissions it asks for, each with why. */
  grants: RecipeGrantOut[];
  /** The automation this business built from it, if any. */
  installed: RecipeInstalledOut | null;
}

export interface RecipeRefIn {
  /** The ready-made automation an app brings, as `<app>/<id>` («appointment/customer_cancelled»): `flow.recipe.list` gives them. */
  recipe: string;
}

export interface RecipeSetAsideOut {
  /** `<app>/<id>` of the recipe. */
  ref: string;
  /** The app that brings it, by its id. */
  app: string;
  /** That app's name, in the reader's language. */
  app_name: string;
  /** Its name, in the reader's language. */
  name: string;
  /** `flow.recipe_needs_apps` or `flow.recipe_invalid`. */
  code: string;
  /** Why this business cannot use it, in the reader's language. */
  message: string;
  /** The apps it needs that this business does not have. */
  apps: string[];
}

export interface RunDetailOut {
  /** The run's id (its reference in the history). */
  id: string;
  /** The id of the automation that ran. */
  flow_id: string;
  /** The version of the automation it runs: the one it had when the run started. */
  flow_version: number;
  /** How it is: `running`; `waiting` (on a wait); `calling` (another system); `asking` (waits for an answer); `succeeded`; `stopped` (by a condition); `failed` (stopped by an error); `cancelled`. */
  status: 'running' | 'waiting' | 'calling' | 'asking' | 'succeeded' | 'stopped' | 'failed' | 'cancelled';
  /** How it started: event, schedule, at (once, on a date) or manual. */
  trigger_kind: 'event' | 'schedule' | 'at' | 'manual';
  /** The event that started it (`sale.sale.completed`); empty for the other kinds. */
  event_name: string;
  /** What its steps read as `input.…`: what the event brought, or what was sent to run it by hand. */
  input: Record<string, unknown>;
  /** The position of the step it is at, or stopped at, counting from 0. */
  step_index: number;
  /** How many steps it has. */
  steps_total: number;
  /** Its steps as they were when it started (its version): the ones its log names by `step`, even after the automation changes. */
  steps: (CommandStep | QueryStep | ConditionStep | DelayStep | HttpStep | AskStep | AssistantStep)[];
  /** What each step did, in order: its step id, `kind`, action (`operation`), `outcome` and when (`at`), with the reason of a failure in `error`. */
  log: LogEntryOut[];
  /** The code of the error that stopped it (`flow.not_allowed`); empty when none did. */
  error_code: string;
  /** The reason of that error, in the caller's language; empty when none. */
  error_message: string;
  /** When a waiting run carries on: the end of its wait or of the time to answer its question; empty when it waits on nothing. ISO 8601 date and time, in UTC. */
  resume_at: string | null;
  /** When it started. ISO 8601 date and time, in UTC. */
  started_at: string;
  /** When it ended; empty while it goes on. ISO 8601 date and time, in UTC. */
  finished_at: string | null;
  /** Who started it: a person's or an API key's name; empty or the platform's own mark when no person did it. */
  started_by: string;
  /** No person did it (started_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Whether it stopped by an error at a step and can still be resumed there (`flow.run.retry`). */
  resumable: boolean;
  /** The words it is named by, in the caller's language: its automation and when it started, as the History says it («Welcome · Oct 15, 2026, 9:00 PM»). */
  label: string;
}

export interface RunIn {
  /** The automation's id. Give it, or its name in `flow`. */
  id?: string | null;
  /** The automation's name, or part of it, when the id is not known («welcome», «cash close»). */
  flow?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** What its steps read as `input.…` (empty: nothing). */
  input?: Record<string, unknown>;
}

export interface RunListIn {
  /** How many runs to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** The automation whose runs to read. */
  flow_id: string;
  /** Keep the runs in this status: running, waiting, succeeded, stopped, failed or cancelled. */
  status?: 'running' | 'waiting' | 'calling' | 'asking' | 'succeeded' | 'stopped' | 'failed' | 'cancelled' | null;
}

export interface RunOut {
  /** The run's id (its reference in the history). */
  id: string;
  /** The id of the automation that ran. */
  flow_id: string;
  /** The version of the automation it runs: the one it had when the run started. */
  flow_version: number;
  /** How it is: `running`; `waiting` (on a wait); `calling` (another system); `asking` (waits for an answer); `succeeded`; `stopped` (by a condition); `failed` (stopped by an error); `cancelled`. */
  status: 'running' | 'waiting' | 'calling' | 'asking' | 'succeeded' | 'stopped' | 'failed' | 'cancelled';
  /** How it started: event, schedule, at (once, on a date) or manual. */
  trigger_kind: 'event' | 'schedule' | 'at' | 'manual';
  /** The event that started it (`sale.sale.completed`); empty for the other kinds. */
  event_name: string;
  /** What its steps read as `input.…`: what the event brought, or what was sent to run it by hand. */
  input: Record<string, unknown>;
  /** The position of the step it is at, or stopped at, counting from 0. */
  step_index: number;
  /** How many steps it has. */
  steps_total: number;
  /** Its steps as they were when it started (its version): the ones its log names by `step`, even after the automation changes. */
  steps: (CommandStep | QueryStep | ConditionStep | DelayStep | HttpStep | AskStep | AssistantStep)[];
  /** What each step did, in order: its step id, `kind`, action (`operation`), `outcome` and when (`at`), with the reason of a failure in `error`. */
  log: LogEntryOut[];
  /** The code of the error that stopped it (`flow.not_allowed`); empty when none did. */
  error_code: string;
  /** The reason of that error, in the caller's language; empty when none. */
  error_message: string;
  /** When a waiting run carries on: the end of its wait or of the time to answer its question; empty when it waits on nothing. ISO 8601 date and time, in UTC. */
  resume_at: string | null;
  /** When it started. ISO 8601 date and time, in UTC. */
  started_at: string;
  /** When it ended; empty while it goes on. ISO 8601 date and time, in UTC. */
  finished_at: string | null;
  /** Who started it: a person's or an API key's name; empty or the platform's own mark when no person did it. */
  started_by: string;
  /** No person did it (started_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Whether it stopped by an error at a step and can still be resumed there (`flow.run.retry`). */
  resumable: boolean;
}

export interface RunPageOut {
  /** The rows of this page. */
  rows: RunOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows were asked for. */
  limit: number;
  /** How many rows were skipped before this page. */
  offset: number;
  /** Runs of this automation that stopped by an error, over all pages. */
  failed: number;
}

export interface RunRefIn {
  /** The run's id (its reference in the history). */
  id: string;
}

export interface SampleIn {
  /** The event's name. */
  event: string;
}

export interface SampleOut {
  /** Whether the event has happened here; false: the rest is empty. */
  found: boolean;
  /** The event's name. */
  event: string;
  /** When it last happened; empty when it never did. ISO 8601 date and time, in UTC. */
  at: string | null;
  /** What it brought, as its steps read it under `input.…`; amounts in cents. */
  payload: Record<string, unknown>;
  /** The amounts it brought, by path (input.total), in its currency, as a person reads them. */
  amounts: Record<string, string>;
  /** What each datum it brought is, by path: an amount is in cents in `payload` and to compare, and a text of a step writes it as money. */
  kinds: Record<string, 'amount' | 'choice' | 'yes_no' | 'date' | 'time' | 'date_time' | 'number' | 'id' | 'text' | 'empty'>;
}

export interface ScheduleTrigger {
  /** On a schedule, in the business's time zone. */
  kind: 'schedule';
  /** How often: day, week or month. */
  every: 'day' | 'week' | 'month';
  /** At what time, HH:MM (24 h). */
  time: string;
  /** For `week`: the day, 0 = Monday … 6 = Sunday. */
  weekday?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** For `month`: the day of the month (a month without it is skipped). */
  day?: number | null;
}

export interface ScheduleTriggerGiven {
  /** On a schedule, in the business's time zone. */
  kind: 'schedule';
  /** How often: day, week or month. */
  every: 'day' | 'week' | 'month';
  /** At what time, HH:MM (24 h). */
  time: string;
  /** For `week`: the day, 0 = Monday … 6 = Sunday. */
  weekday?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** For `month`: the day of the month (a month without it is skipped). */
  day?: number | null;
}

export interface SecretOut {
  /** The secret's id. */
  id: string;
  /** Its name, which a call's step writes as `{{secret.NAME}}`; never its value. */
  name: string;
  /** When it was first saved. ISO 8601 date and time, in UTC. */
  created_at: string;
  /** When its value was last saved. ISO 8601 date and time, in UTC. */
  updated_at: string;
  /** Who saved its value last: a person's or an API key's name; empty or the platform's own mark when no person did it. */
  updated_by: string;
  /** No person did it (updated_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
}

export interface SecretPageOut {
  /** The saved secrets, by name, up to 100. */
  rows: SecretOut[];
  /** Whether this server can keep and use secrets (it has its key). */
  available: boolean;
}

export interface SecretRefIn {
  /** The secret's name: upper case letters, digits and _, up to 64 (`STRIPE_KEY`). */
  name: string;
}

export interface SecretSetIn {
  /** The secret's name: upper case letters, digits and _, up to 64 (`STRIPE_KEY`). */
  name: string;
  /** The value, typed by the person on the screen; it is never shown again. */
  value: string;
}

export interface StatusIn {
  /** The event it starts with. */
  event: string;
  /** The action it may run. */
  operation: string;
}

export interface StatusOut {
  /** Automations that start with the event and may run the action. */
  total: number;
  /** Of those, the ones that are on. */
  enabled: number;
  /** Automations that start with the event and hold no permission yet. */
  unfinished: number;
}

export interface TestIn {
  /** The automation, when it is saved: its permissions are taken from it. */
  id?: string | null;
  /** The automation to try, saved or not, as JSON text: `{"trigger": …, "steps": […]}`. When it starts, by `kind`: `event` (something happens: `event` is its name, as `sale.sale.completed`, and `filter` an optional condition on what it brings), `schedule` (`every` day, week or month at `time` HH:MM in the business's time zone; `weekday` 0=Monday for a week, `day` 1-31 for a month), `at` (once, at `at`, an ISO date and time with its offset) or `manual` (only when somebody runs it). */
  document: string;
}

export interface TestOut {
  /** The last real event it is tried against; `found` is false when there is none, as for an automation that does not start on an event. */
  sample: SampleOut;
  /** Whether that event would start it: false when its «Only when…» does not hold. */
  starts: boolean;
  /** The comparisons of its «Only when…» that do not hold. */
  trigger_failed: ClauseOut[];
  /** What each step would do, in order. */
  steps: TestStepOut[];
}

export interface TestStepOut {
  /** The step's id. */
  id: string;
  /** The step's kind: an action, a read, a condition, a wait, a call to another system, a question to a person or an AI step. */
  kind: 'command' | 'query' | 'condition' | 'delay' | 'http' | 'ask' | 'assistant';
  /** What it would do: `would_run`; `stops_here` (a condition that does not hold); `cannot_tell` (it reads a step not known here); `waits`; `refused` (its data say no); `not_allowed` (no permission yet); `unavailable` (the action is gone); `high_risk` (it needs a person); `not_reached`; `skipped` (its «Only if…» does not hold); `would_call`; `would_ask`; `would_ask_assistant`. */
  outcome: 'high_risk' | 'would_run' | 'stops_here' | 'cannot_tell' | 'waits' | 'refused' | 'not_allowed' | 'unavailable' | 'not_reached' | 'skipped' | 'would_call' | 'would_ask' | 'would_ask_assistant';
  /** The action or read it runs, by name; empty for the other kinds. */
  operation: string;
  /** The data it would get, with the paths and the `{{…}}` already filled in from the sample. */
  params: Record<string, unknown>;
  /** The data of the step that would come out empty, by name (`title`). */
  empty: string[];
  /** The fields of the step that read a step that does not run here, by name (`title`; `body` of a call). */
  unknown: string[];
  /** Of a `refused` step, why each datum is refused, by name. */
  errors: Record<string, string>;
  /** The comparisons that do not hold: of a condition that stops here or an «Only if…» that skips it. */
  failed: ClauseOut[];
  /** Of a wait, how many seconds it waits. */
  seconds: number | null;
  /** The data an «Ask the agent» step keeps fixed, action by action. */
  pinned: PinnedOut[];
}

export interface UnansweredNotice {
  /** The action done: a permission of the automation. */
  operation: string;
  /** What it receives, each input by its name. */
  params: Record<string, unknown>;
}

export interface UnansweredNoticeGiven {
  /** The action done: a permission of the automation. */
  operation: string;
  /** What it receives, each input by its name. */
  params?: Record<string, unknown>;
}

export interface UpdateIn {
  /** The automation's id. Give it, or its name in `flow`. */
  id?: string | null;
  /** The automation's name, or part of it, when the id is not known («welcome», «cash close»). */
  flow?: string | null;
  /** A new name; empty: the Hub's name for an automation without one, in the person's language. */
  name?: string | null;
  /** When it starts, by its `kind`. */
  trigger?: EventTriggerGiven | ScheduleTriggerGiven | AtTrigger | ManualTrigger | null;
  /** What it does, in order, each step by its `kind`. Every step but a condition may carry `run_if` («Only if…», comparisons as in a condition's `when`): when they do not all hold, the step is skipped (later steps read `steps.<id>.skipped`) and the run goes on. A step that runs something (an action, a read, a call or the assistant) may carry `on_error`: `stop` (none: the run stops with its reason) or `continue` (the failure is written in the step, later steps read `steps.<id>.failed` and `steps.<id>.error_code`, and the run goes on). A value in `params` is a literal, a path that keeps its type (`input.customer_id`) or text with `{{input.name}}` inside. Money is in cents. */
  steps?: (CommandStepGiven | QueryStepGiven | ConditionStep | DelayStepGiven | HttpStepGiven | AskStepGiven | AssistantStepGiven)[] | null;
}

export interface WaitingNotice {
  /** The action that tells them: a permission of the automation. */
  operation: string;
  /** What it receives, each input by its name. */
  params: Record<string, unknown>;
  /** The input of `params` the assistant words, in the language of whoever waits; without its words, the one written there goes. */
  said: string;
  /** The action done when whoever was told gets no yes: a no, or nobody answering in time. */
  unanswered?: UnansweredNotice | null;
}

export interface WaitingNoticeGiven {
  /** The action that tells them: a permission of the automation. */
  operation: string;
  /** What it receives, each input by its name. */
  params?: Record<string, unknown>;
  /** The input of `params` the assistant words, in the language of whoever waits; without its words, the one written there goes. */
  said: string;
  /** The action done when whoever was told gets no yes: a no, or nobody answering in time. */
  unanswered?: UnansweredNoticeGiven | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** What an automation can start on and do here: the events of the active apps and the actions and reads it can be granted, with the data each one takes. Narrowed by apps or by names; an event read by its name also brings the data it brought the last time it happened here, each datum with its path, its name on the screens and its kind (an amount is in cents), and at times it may bring a datum its last one did not. One that has not happened here yet brings what its app sends, a datum without its kind unless its app declares it (an amount, a value of a list). */
    'flow.catalog.read': { input: CatalogIn; output: CatalogOut };
    /** Discards a draft automation still waiting for review; it is kept as a record. A draft already used or discarded cannot be decided again. */
    'flow.draft.dismiss': { input: DraftRefIn; output: DraftOut };
    /** One draft automation by its id: its name, trigger and steps, the doubts noted in it and whether it still waits, was used or was discarded. Unlike flow.draft.list, it also finds the drafts already used or discarded. */
    'flow.draft.get': { input: DraftRefIn; output: DraftOut };
    /** Lists the draft automations still waiting for review, the newest first. Drafts already used or discarded are left out. */
    'flow.draft.list': { input: DraftListIn; output: Page_DraftOut_ };
    /** Proposes a draft automation («when X happens, do Y») that waits in Automations for someone to review it: it runs nothing and holds no permissions. It has one to eight steps, each an action, a condition or a wait; flow.flow.create with its draft_id makes it an automation. When a ready-made automation does it (flow.recipe.list), flow.recipe.enable turns that one on instead. What could not be worked out goes in notes, each datum by its name on the screens and never by its path. */
    'flow.draft.propose': { input: DraftProposeIn; output: DraftOut };
    /** The last time an event really happened in this business, with what it brought, its amounts as they are read and what each datum is. found is false when it has not happened here yet. */
    'flow.event.sample': { input: SampleIn; output: SampleOut };
    /** Creates an automation from scratch, from a gallery card or from a draft (draft_id, marked as used in the same step). It is born paused and with no permissions: flow.flow.grant allows what it may run and flow.flow.set_enabled turns it on. When a ready-made automation does it (flow.recipe.list), flow.recipe.enable turns that one on instead. */
    'flow.flow.create': { input: CreateIn; output: FlowOut };
    /** Deletes an automation by its id or its name: it stops at once, its waiting runs and their questions are cancelled and its history stays. It cannot be undone; flow.flow.set_enabled pauses one for a while instead. */
    'flow.flow.delete': { input: FlowRefIn; output: DeletedOut };
    /** One automation by its id or its name: its trigger, its steps, the permissions it needs and the ones it lacks, and its last run. flow.flow.list finds several at once. */
    'flow.flow.detail': { input: FlowRefIn; output: FlowOut };
    /** Copies an automation as «Copy of …», paused, with the same trigger and steps and none of its permissions or history. Sending the same attempt key again returns the copy already made. */
    'flow.flow.duplicate': { input: DuplicateIn; output: FlowOut };
    /** Sets the whole list of actions and reads an automation may run, by name; whatever is not in the list is withdrawn. A list that names something this business does not have, or that the caller may not do, is refused whole. */
    'flow.flow.grant': { input: GrantIn; output: FlowOut };
    /** Lists the automations of this business, the last changed first, each with what starts it, whether it is on, the permissions it still lacks and its last run. Filters by words of its name, of its event or of its actions, by on or paused and by how it starts. */
    'flow.flow.list': { input: FlowListIn; output: Page_FlowOut_ };
    /** Runs an automation now, for real, by its id or its name, with input as what its steps read. Only when it is on; flow.flow.test shows what it would do without effects. */
    'flow.flow.run': { input: RunIn; output: RunOut };
    /** Turns an automation on or pauses it, by its id or its name. A schedule turned on counts from now, and one turned on without every permission it needs does nothing until they are granted. */
    'flow.flow.set_enabled': { input: EnabledIn; output: FlowOut };
    /** Counts the automations that start with one event and may run one action, how many of those are on, and how many listen to the event with no permission yet. Three numbers and no names: flow.flow.list names them. */
    'flow.flow.status': { input: StatusIn; output: StatusOut };
    /** Tries an automation, saved or not, without effects: walks its steps against the last time its event happened here and reports what each step would do. Nothing runs; it shows what would come out empty, what an action would refuse, where a condition would stop it and what is not allowed yet. */
    'flow.flow.test': { input: TestIn; output: TestOut };
    /** Changes the name, the trigger or the steps of an automation, by its id or its name; only what is sent changes, and its permissions and its switch stay. Changing the trigger or the steps raises its version, and the runs already under way go on with the version they started with. What its app fixes on one built from a recipe (fixed_by_app of flow.flow.detail) cannot be left out, only given another value. What one built from a recipe lacks of what its app brings today is in flow.recipe.list, and flow.recipe.repair adds it. */
    'flow.flow.update': { input: UpdateIn; output: FlowOut };
    /** Answers yes or no, with an optional note, to a question an automation is waiting on: a yes carries its run on, a no does what its step says. Only the role it was asked of or whoever runs the business; an expired or already decided one is refused. */
    'flow.question.answer': { input: AnswerIn; output: AnsweredOut };
    'flow.question.count_pending': { input: Record<string, never>; output: PendingCountOut };
    /** One question an automation asked and is waiting on, by its id: what it asks, its details, the change it waits on, if any, and until when. Only for the role it was asked of or whoever runs the business; a closed one is not found. */
    'flow.question.get': { input: QuestionRefIn; output: QuestionOut };
    /** Lists the questions automations asked and are waiting on that the caller may answer, the soonest to expire first, up to 100. A role sees the ones asked of it; whoever runs the business sees them all. */
    'flow.question.list': { input: Record<string, never>; output: QuestionPageOut };
    'flow.question.notices': { input: QuestionNoticesIn; output: QuestionNoticesOut };
    /** Turns off a ready-made automation built here from an app's recipe: it is paused, never deleted, and keeps its permissions and history. flow.recipe.enable turns it on again as it was. */
    'flow.recipe.disable': { input: BuiltRecipeIn; output: FlowOut };
    /** Turns on a ready-made automation an app brings. The first time it is built and left on with exactly the permissions the recipe asks for; afterwards the one already built is switched on as the owner left it. */
    'flow.recipe.enable': { input: RecipeRefIn; output: RecipeEnabledOut };
    /** Lists the ready-made automations the active apps bring, with what each does, the permissions it asks for and why, and the automation built here from it, if any. Also the ones this business cannot use and why; offset reads on where a cut list stopped. One that does what is wanted is turned on with flow.recipe.enable, not copied with flow.flow.create or flow.draft.propose; flow.recipe.repair adds what its app brought since it was built. */
    'flow.recipe.list': { input: RecipeListIn; output: RecipeListOut };
    /** Repairs a ready-made automation built from an older version of its recipe with what its app added since. Only the conditions on when it starts and the data its app fixes in its AI steps are added; its name, permissions and switch stay, and with nothing to repair nothing changes. */
    'flow.recipe.repair': { input: BuiltRecipeIn; output: FlowOut };
    /** Gives a ready-made automation back the version its app brings today: its name, trigger, steps and exactly the recipe's permissions replace the owner's changes. It stays on or paused and keeps its history; what the owner changed is lost. */
    'flow.recipe.restore': { input: BuiltRecipeIn; output: FlowOut };
    /** One run by its id (its reference in the history): how it ended or where it waits, each step, the reason of a failure and whether it can be resumed. It comes named by its automation and when it started. */
    'flow.run.get': { input: RunRefIn; output: RunDetailOut };
    /** Lists the runs of one automation, the newest first, each with its status, its steps and the reason of a failure, and how many of its runs failed in all. Filters by status. */
    'flow.run.list': { input: RunListIn; output: RunPageOut };
    /** Resumes a run that stopped by an error at the step that failed, once its cause is fixed; the steps before it are not repeated. Only within 7 days and with the automation on, and it acts for real. */
    'flow.run.retry': { input: RunRefIn; output: RunOut };
    /** Deletes a secret by its name. The automations whose calls use it fail with flow.secret_not_found until it is saved again. */
    'flow.secret.delete': { input: SecretRefIn; output: DeletedOut };
    /** Lists the names of the secrets saved for the automations' calls to other systems, never their values, and whether this server can keep secrets. Up to 100, by name. */
    'flow.secret.list': { input: Record<string, never>; output: SecretPageOut };
    /** Saves a secret (an API key, a token) by name for the automations' calls to other systems; saving a name again replaces its value. Its value is never shown again, and a server without the key to keep secrets refuses it. */
    'flow.secret.set': { input: SecretSetIn; output: SecretOut };
  }
}
