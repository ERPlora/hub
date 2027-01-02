// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AccessDoorOut {
  /** Whether this browser offers the PIN pad: a shared device of the hub that asks. */
  pin: boolean;
  /** The faces of the grid; none where the PIN is not offered. */
  people: PinPersonOut[];
  /** Seconds this address still waits after too many wrong PINs; 0 when it may try. */
  wait: number;
  /** erplora.com's plans, for «Upgrade plan» when another device's entry ended this one; empty in ERPlora's own business, which has no plan. */
  plan_url: string;
}

export interface AccessSettingsOut {
  /** When the PIN pad asks who is at the till: always (again after the minutes without use), per_shift (once, until signing out) or never (no PIN pad). */
  pin_policy: 'always' | 'per_shift' | 'never';
  /** Minutes without use before the PIN pad asks again; only used with pin_policy always. */
  pin_inactivity_minutes: 1 | 5 | 10 | 15 | 30;
  /** How many digits a new PIN has; PINs of the other length keep working. */
  pin_length: 4 | 6;
  /** Whether the person who asks may change them (who runs the hub). */
  can_change: boolean;
}

/** Only the fields sent change (each control saves on its own); at least one. */
export interface AccessSettingsUpdateIn {
  /** When the PIN pad asks who is at the till: always (again after the minutes without use), per_shift (once, until signing out) or never (no PIN pad). Not sent: unchanged. */
  pin_policy?: 'always' | 'per_shift' | 'never' | null;
  /** Minutes without use before it asks again; needed with pin_policy always, and only used with it. */
  pin_inactivity_minutes?: 1 | 5 | 10 | 15 | 30 | null;
  /** Digits of a new PIN, 4 or 6. Not sent: unchanged. */
  pin_length?: 4 | 6 | null;
}

/** The people with activity in the business; the plan's places are ``people`` of the same answer. */
export interface ActivityUsageOut {
  /** With activity in the last 5 minutes; None in a demo. */
  active_now: number | null;
  /** In the 30 days the last night measured ends; None before the first night. */
  last_30_days: number | null;
  /** The day it was measured, in the business's time zone; None before the first night. */
  day: string | null;
}

/** An app this business has that publishes operations, and what a key may do on it. */
export interface ApiAppOut {
  /** The app's id, the key of the scopes. */
  id: string;
  /** The app's name, in the person's language. */
  name: string;
  /** What it publishes: read for its queries; create, update and delete. */
  actions: ('read' | 'create' | 'update' | 'delete')[];
}

export interface ApiDocOut {
  /** The OpenAPI document of what this business's apps publish. */
  document: Record<string, unknown>;
  /** The apps in it (its tags), by name. */
  apps: ApiAppOut[];
}

export interface ApiDocSettingsOut {
  /** Whether the business shows its API's documentation; it comes hidden. */
  docs_enabled: boolean;
  /** Whether who asks may change it (who runs the business). */
  can_change: boolean;
}

export interface ApiDocSettingsUpdateIn {
  /** true shows the API's documentation; false hides it. */
  docs_enabled: boolean;
}

export interface ApiKeyCreateIn {
  /** A name to tell it apart, after the system that uses it. */
  name: string;
  /** The most requests a minute it may make. */
  rate_per_minute?: number;
  /** What it may do: per app, or "*" for every app, the actions given there; never more than who makes it may do. */
  scopes: Record<string, ('read' | 'create' | 'update' | 'delete')[]>;
}

export interface ApiKeyIdIn {
  /** The key's id, as the list of keys gives it. */
  id: string;
}

export interface ApiKeyListOut {
  /** Every key of the business, the newest first, the revoked ones too. */
  keys: ApiKeyOut[];
  /** The apps of the business a key can reach, with what each publishes. */
  apps: ApiAppOut[];
  /** The most who asks may give a key: per app, and on "*" (every app), what they may do there. */
  grantable: Record<string, ('read' | 'create' | 'update' | 'delete')[]>;
}

export interface ApiKeyOut {
  /** The key's id. */
  id: string;
  /** The name the business gave it, after the system that uses it. */
  name: string;
  /** The token's first characters, to tell it apart; never the whole token. */
  prefix: string;
  /** What it may do: per app, or "*" for every app, the actions given there. */
  scopes: Record<string, ('read' | 'create' | 'update' | 'delete')[]>;
  /** The most requests a minute it may make. */
  rate_per_minute: number;
  /** Who made it, by name. */
  created_by: string;
  /** When it was made, ISO 8601 with its UTC offset. */
  created_at: string;
  /** When its token was last replaced; null if never. */
  rotated_at: string | null;
  /** When a request last came with it; null if never. */
  last_used_at: string | null;
  /** When it was revoked, for good; null while it works. */
  revoked_at: string | null;
}

export interface ApiKeyRevokeOut {
  /** The key, now revoked: it stays listed for the record. */
  key: ApiKeyOut;
}

/** A key just made or rotated, with its whole token: the only time it is shown. */
export interface ApiKeyTokenOut {
  /** The key, as the list shows it. */
  key: ApiKeyOut;
  /** The whole token, sent as Authorization: Bearer on each request; the Hub keeps only its digest. */
  token: string;
}

/** ``base.app.enable`` and ``base.app.disable``: one app of the business, by its name or its id; the assistant's card names it as ``base.app.get`` reads it, never by its id. */
export interface AppChangeIn {
  /** The app: its name as the person says it (e.g. «Reservas»), or its id. A name that fits several apps is refused naming them: ask the person which one. */
  app: string;
}

/** The app as it is now, and the apps that went on (or off) with it. ``creating``: its tables are being made in the hub's own database (202); the Apps screen follows it until it is on (``base.app.list``). */
export interface AppChangeOut {
  /** The app's id. */
  app: string;
  /** on, off, or creating while its tables are made (answered with 202): on in a moment. */
  state: 'on' | 'off' | 'creating';
  /** The business turned it on itself, which the plan's limit counts. */
  chosen: boolean;
  /** Turned on with it because it needs them, or off with it because nothing else needs them any more. */
  along: AppNameOut[];
  /** It was on already (turning it on) or off already (turning it off): nothing went on or off. */
  already: boolean;
}

export interface AppDatasetsOut {
  /** The app's id. */
  id: string;
  /** The app's name, in the person's language. */
  label: string;
  /** Its icon, an Iconify name. */
  icon: string;
  /** Empty: the app travels without data of its own. */
  datasets: DatasetCountOut[];
  /** It has data of its own that does not travel in the file: its history, its people, fiscal data, its settings or what is bound to something outside the business. */
  keeps_data: boolean;
}

export interface AppFolderOut {
  /** The app that shows it, as shown_by names it. */
  app: string;
  /** The folder's name, in the person's language. */
  name: string;
  /** The label of what opens the record a file of it belongs to. */
  opens: string;
}

/** ``base.help.get``: the app whose help is asked for, whole or one task of it. */
export interface AppHelpIn {
  /** The app's id, as its screens' addresses start (e.g. «table»), or «base» for the Hub's own screens (Home, Employees, Files, Apps, System, Settings, My profile). */
  app: string;
  /** The id of one task of that app, as the whole help or its manual gives it, to read it alone: its steps, what happens if it fails and the tools that do it. Empty: every task, without their tools. */
  flow?: string;
  /** How many items of the answer's list to leave out, to read on where a cut answer stopped. */
  offset?: number;
}

/** The app's help in ``language``, the person's own or else the WORKBOOK's source language; ``video`` is the YouTube video id of the app, when it has one. */
export interface AppHelpOut {
  /** The app's id. */
  app: string;
  /** The app's name, in the help's language. */
  name: string;
  /** The language the help is in. */
  language: '' | 'es' | 'en';
  /** The YouTube id of the app's video; null without one. */
  video: string | null;
  /** What the app is for, in markdown. */
  purpose: string;
  /** The screens the person can see; none when read from an offset. */
  screens: HelpScreenOut[];
  /** Its tasks the person does, from the offset on. */
  flows: HelpFlowOut[];
}

export interface AppListOut {
  /** Every app of the business, on or not. */
  apps: AppOut[];
  /** The business's country by its name in the reader's language; Spain for one without a country. */
  country_name: string;
  /** erplora.com's store of this business's apps, where a paid one is bought; empty in ERPlora's own business. */
  store_url: string;
  /** erplora.com's plans of this business, where a higher limit is bought. */
  plan_url: string;
  /** How many apps the plan lets the business choose; null: no limit. */
  max_apps: number | null;
  /** How many it chose and are on: what the limit counts, not what came along with them. */
  enabled: number;
}

export interface AppLoadOut {
  /** The app's id. */
  id: string;
  /** The app's name, in the person's language. */
  label: string;
  /** A dataset's statuses, or inactive (not on here), unknown (this hub does not have it), not_selected, waiting (being set up) or setup_failed. */
  status: 'applied' | 'partial' | 'already' | 'failed' | 'empty' | 'discarded' | 'inactive' | 'unknown' | 'not_selected' | 'waiting' | 'setup_failed';
  /** Why an app of the blueprint that was off could not be turned on («inactive»: the plan's limit of apps, no right to it…), or how the one the load waits for goes («waiting»: being set up, its data comes by itself; «setup_failed»: it could not be set up yet), in the person's language; empty otherwise. */
  reason: string;
  /** How each of its datasets went. */
  datasets: DatasetLoadOut[];
}

export interface AppNameOut {
  /** The app's id. */
  id: string;
  /** The app's name, in the reader's language. */
  name: string;
}

/** A module as the Apps screen paints it, with the business's right to it. */
export interface AppOut {
  /** The app's id. */
  id: string;
  /** The app's name, in the reader's language. */
  name: string;
  /** The app's icon, an Iconify name. */
  icon: string;
  /** The group of the apps page: sales, catalog, people, restaurant or organization. */
  category: string;
  /** The group's name, in the reader's language. */
  category_label: string;
  /** What it is for, in one sentence in the reader's language. */
  summary: string;
  /** Paid apart on erplora.com, whose store has its price. */
  premium: boolean;
  /** Where the business's right to it comes from: free, its plan, a purchase, required by an app that needs it, or missing. */
  right: 'free' | 'plan' | 'purchase' | 'required' | 'missing';
  /** on; off (turned off, or never on); blocked while the business has no right to it; creating while its tables are made; failed when making them failed (base.app.retry tries again). */
  state: 'on' | 'off' | 'blocked' | 'creating' | 'failed';
  /** The business turned it on itself, which the plan's limit counts; not when it came along with another app. */
  chosen: boolean;
  /** The first screen of its menu this person may open; null when it cannot be opened. */
  path: string | null;
  /** The apps it needs, directly or not, by id: they come along when it is turned on. */
  requires: string[];
  /** The apps on that need it, by id: they go off first. */
  required_by: string[];
  /** Why flipping its switch is refused now, in the reader's language; null when nothing refuses it. */
  refusal: string | null;
  /** What else flipping its switch turns on or off, as its question says it before the yes, in the reader's language; empty when it changes only this app. */
  along_said: string;
  /** The business's country requires it: once on there, it never goes off. */
  mandatory: boolean;
}

/** ``base.app.get``: one app of the business, by its name or its id. */
export interface AppRefIn {
  /** The app: its name as the person says it (e.g. «Reservas»), or its id. A name that fits several apps is refused naming them: ask the person which one. */
  app: string;
}

/** Which app a name names: its id, its name in the reader's language, its state and whether the business's country requires it, as the Apps screen says them (``AppOut.state``: ``creating`` and ``failed`` while a hub's own database gets its tables; ``AppOut.mandatory``). */
export interface AppRefOut {
  /** The app's id. */
  id: string;
  /** The app's name, in the reader's language. */
  name: string;
  /** What it is for, as the apps page says it. */
  summary: string;
  /** on, off, blocked (no right to it), creating (being set up) or failed (it could not be set up). */
  state: 'on' | 'off' | 'blocked' | 'creating' | 'failed';
  /** The business's country requires it: once on, it never goes off. */
  mandatory: boolean;
}

export interface ApprovalActionOut {
  /** The operation, by its name. */
  operation: string;
  /** What the action is called, without figures. */
  label: string;
}

/** What Employees › Approvals keeps on screen to export: its search and its filters; none, the whole record. */
export interface ApprovalExportIn {
  /** Words of the action, or of who approved it or who did it. */
  search?: string;
  /** From this day, YYYY-MM-DD in the business's time zone. */
  at_from?: string | null;
  /** Up to this day, included. */
  at_to?: string | null;
  /** Only this action, by its operation's name. */
  operation?: string;
  /** Only those let through with a PIN, with a badge or by the role of who did it. */
  way?: 'pin' | 'badge' | 'role' | null;
  /** Only the actions done (true) or the approvals never used (false). */
  used?: boolean | null;
}

export interface ApprovalExportOut {
  /** The file's name, in the person's language. */
  filename: string;
  /** The file's type. */
  content_type: string;
  /** Actions in the file. */
  rows: number;
  /** The file itself, CSV text with a header row, in the person's language. */
  csv: string;
}

/** A manager approves one refused command: their person and PIN, or their badge. */
export interface ApprovalIn {
  /** The refused operation, by its name. */
  operation: string;
  /** The refused request's, from requires_elevation. */
  fingerprint: string;
  /** The id of who approves, from base.approval.approvers. */
  person?: string | null;
  /** Their PIN; with person, instead of a badge. */
  pin?: string | null;
  /** Their card's number, as the reader types it; instead of person and PIN. */
  badge?: string | null;
}

/** A page of the record, with the search and the filters of the export. */
export interface ApprovalListIn {
  /** Words of the action, or of who approved it or who did it. */
  search?: string;
  /** From this day, YYYY-MM-DD in the business's time zone. */
  at_from?: string | null;
  /** Up to this day, included. */
  at_to?: string | null;
  /** Only this action, by its operation's name. */
  operation?: string;
  /** Only those let through with a PIN, with a badge or by the role of who did it. */
  way?: 'pin' | 'badge' | 'role' | null;
  /** Only the actions done (true) or the approvals never used (false). */
  used?: boolean | null;
  /** Column to sort by. */
  sort?: 'at' | 'approved_by' | 'requested_by' | 'way' | 'used';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
  /** How many actions to return (1 to 100). */
  limit?: number;
  /** How many actions to skip, to read the next pages. */
  offset?: number;
}

export interface ApprovalListOut {
  /** The page asked, in the order asked. */
  approvals: ApprovalOut[];
  /** Actions the search and the filters keep, in every page. */
  total: number;
  /** Each action of the whole record once: the «Action» filter. */
  actions: ApprovalActionOut[];
}

export interface ApprovalOut {
  /** The entry's id in the record. */
  id: string;
  /** When it was approved or done, ISO 8601 with its UTC offset. */
  at: string;
  /** The action, in words, with the figures of what was done. */
  action: string;
  /** What the action is called, without figures: the «Action» filter. */
  operation_label: string;
  /** The operation, by its name. */
  operation: string;
  /** Who did it, or asked to. */
  requested_by: string;
  /** No person did it (requested_by): the platform (the system, an automation, a recovery). */
  requested_by_platform: boolean;
  /** Who approved it; empty when whoever did it needed no approval (way role). */
  approved_by: string;
  /** How it was let through: pin or badge of who approved it, or role when who did it needed no approval. */
  way: 'pin' | 'badge' | 'role';
  /** Whether the action was done: an approval given and never used did nothing. */
  used: boolean;
  /** When the action was done; null if never. */
  used_at: string | null;
}

/** The pass of one use (header X-Elevation-Token), shown once, and who approved. */
export interface ApprovalPassOut {
  /** The pass, sent once as the X-Elevation-Token header of the same request. */
  token: string;
  /** Who approved it, by name. */
  approver: string;
  /** Seconds the pass lasts. */
  expires_in: number;
}

export interface ApproverOut {
  /** The person's id in the hub, to approve with their PIN. */
  id: string;
  /** Their name. */
  name: string;
  /** The initials on their tile. */
  initials: string;
  /** How many digits this person's PIN has: their pad enters at the last one. */
  pin_length: number;
}

export interface ApproversIn {
  /** The refused operation, by its name. */
  operation: string;
}

export interface ApproversOut {
  /** Who holds the action's permission and has a PIN; nobody for an action no app names. */
  people: ApproverOut[];
}

/** A tool the model asked for, as the gateway gave it: its id, its name (``demo__item__create``) and its arguments as the model wrote them (JSON text); ``shown``, set by the Hub on the one whose card waits, the fingerprint of what that card showed, which the panel gives back with the calls that wait, so that the yes is for that card alone. */
export interface AssistantCallIn {
  /** The call's id, as the gateway gave it. */
  call_id: string;
  /** The tool's name. */
  name: string;
  /** Its arguments, JSON text. */
  arguments: string;
  /** The fingerprint of what the card of this call showed the person; empty while no card was drawn for it. */
  shown: string;
}

/** A tool the model asked for, as the gateway gave it: its id, its name (``demo__item__create``) and its arguments as the model wrote them (JSON text); ``shown``, set by the Hub on the one whose card waits, the fingerprint of what that card showed, which the panel gives back with the calls that wait, so that the yes is for that card alone. */
export interface AssistantCallInGiven {
  /** The call's id, as the gateway gave it. */
  call_id: string;
  /** The tool's name. */
  name: string;
  /** Its arguments, JSON text. */
  arguments?: string;
  /** The fingerprint of what the card of this call showed the person; empty while no card was drawn for it. */
  shown?: string;
}

export interface AssistantCardOut {
  /** The write, by its operation's name. */
  operation: string;
  /** Its app, by id. */
  app: string;
  /** Where it happens, in the person's language. */
  app_name: string;
  /** The last part of the operation's name. */
  action: string;
  /** high: a dangerous write, confirmed by typing. */
  risk: 'normal' | 'high';
  /** The data it sends, as the card shows them. */
  fields: AssistantFieldOut[];
  /** How many records it touches, for a write over several. */
  count: number | null;
  /** What to type to confirm a dangerous write; empty for a normal one. */
  confirm_word: string;
  /** A dangerous write that names no record: not done from the chat. */
  blocked: boolean;
  /** The business's currency, for its amounts. */
  money: AssistantMoneyOut | null;
  /** What a dangerous write will do, as the read its app declares answers it for this person; none when its app declares no preview. */
  preview: AssistantFieldOut[] | null;
  /** A write of settings (an app's, or the person's own): it touches no record, so the card names every datum, the first too. */
  settings: boolean;
}

/** The person's answer to the card of the first pending write: ``accepted``, what it typed when the card asks to type (a word, or how many) and ``stop`` («Cancel all»: this write and the rest of the turn). */
export interface AssistantDecisionIn {
  /** The call whose card was answered. */
  call_id: string;
  /** true: yes to the card; false: no to this write. */
  accepted: boolean;
  /** What the person typed when the card asks to type. */
  typed?: string;
  /** true: cancel this write and the rest of the turn. */
  stop?: boolean;
}

export interface AssistantExecutedOut {
  /** The call's id. */
  call_id: string;
  /** The operation («demo.item.create»), or the tool's name when there was none. */
  name: string;
  /** The operation's app, by id; empty when there was none. */
  app: string;
  /** Where it happened, in the person's language, as its card says it: the app's name, or the platform's screen («Settings»); empty when there was no operation. */
  app_name: string;
  /** The platform's screen it happened on, by its key («settings»), for the receipt to name it in the language it is read in; empty for an app's (its menu names it). */
  screen: string;
  /** A read, a write, or empty without an operation. */
  kind: 'query' | 'command' | '';
  /** ok; error; refused (not allowed); cancelled (the person said no). */
  outcome: 'ok' | 'error' | 'refused' | 'cancelled';
  /** The error's code when it failed; empty when it went well. */
  code: string;
  /** Why it failed, for its receipt, keyed by the language it is said in («es»); empty unless it failed. */
  reason: Record<string, string>;
  /** The file a read hands the person (a CSV export), to download under the answer. */
  file: AssistantHandedFileOut | null;
}

export interface AssistantFieldOut {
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
  money: AssistantMoneyOut | null;
}

export interface AssistantHandedFileOut {
  /** The file's name. */
  filename: string;
  /** The file's type. */
  content_type: string;
  /** The whole file, as its screen's button saves it: a text as it is, any other type in base64. */
  content: string;
}

export interface AssistantMoneyOut {
  /** ISO 4217 code. */
  currency: string;
  /** Decimals of its amounts, which come in the smallest unit. */
  decimals: number;
}

/** A tool the page open in the browser offers the assistant, which does its calls itself: a name no tool of the Hub may have (theirs join their words with two ``_``), what it is for, in English, and the JSON Schema of its arguments. */
export interface AssistantPageToolIn {
  /** The tool's name. */
  name: string;
  /** What the tool does, in English. */
  description: string;
  /** The JSON Schema of its arguments. */
  parameters: Record<string, unknown>;
}

/** What erplora.com's ``report`` door takes, with its limits: a long answer is reported whole. */
export interface AssistantReportIn {
  /** The answer's id in the chat. */
  message_id: string;
  /** incorrect; harmful; instructions (it did not follow them); other. */
  reason: 'incorrect' | 'harmful' | 'instructions' | 'other';
  /** What the person adds. */
  comment?: string;
  /** The question that led to it. */
  question?: string;
  /** The answer reported, whole. */
  answer: string;
  /** The answer brought pages of the web: its text is not mailed. */
  web?: boolean | null;
  /** Which assistant gave the answer: the one of the server or the one of the browser. */
  mode?: 'server' | 'browser';
}

export interface AssistantReportOut {
  /** erplora.com took the report. */
  sent: boolean;
  /** That answer was reported already: nothing new was sent. */
  duplicate: boolean;
}

/** A turn of the assistant: the whole conversation (the person's browser keeps it), the tools the model asked for that still wait (``pending``) with their ``continuation``, the person's answer to the first one's card, whether the person is setting up the business (``setup``: the checklist goes to the model, read again), the tools the open page offers (``page_tools``) and what it says of itself (``page_now``). */
export interface AssistantTurnIn {
  /** The whole conversation, oldest first, in the chat format of role and content. */
  messages: Record<string, unknown>[];
  /** The previous turn's continuation. */
  continuation?: string | null;
  /** The tools asked for that still wait, as the last turn gave them. */
  pending?: AssistantCallInGiven[];
  /** The person's answer to the first one's card. */
  decision?: AssistantDecisionIn | null;
  /** The person is setting up the business: the checklist goes along. */
  setup?: boolean;
  /** The tools the page open in the browser offers: the model is offered them too, and the page does their calls, so they come back answered in the conversation and never in the calls that wait. */
  page_tools?: AssistantPageToolIn[];
  /** What the open page said of itself when the person sent the message, by the name of the tool that says it: the model hears it beside that message, as data, and the conversation never keeps it. */
  page_now?: Record<string, unknown>;
}

/** The turn made ready (the route streams it, ``text/event-stream``): the tools' results to keep (``append``), what ran (``executed``), the card of the write that waits (``confirm``) with what still waits (``pending``), and what goes to the gateway (``messages``, ``tools``, ``instructions``, ``continuation``; no tool on the last round of the request); ``stop``, why it goes no further (``assistant.too_many_steps``). */
export interface AssistantTurnOut {
  /** The conversation for the gateway. */
  messages: Record<string, unknown>[];
  /** The tools' results to keep in the conversation. */
  append: Record<string, unknown>[];
  /** What ran in this turn, for its receipts. */
  executed: AssistantExecutedOut[];
  /** The card of the write that waits for a yes. */
  confirm: AssistantCardOut | null;
  /** The tools asked for that still wait, to send back. */
  pending: AssistantCallIn[];
  /** The tools offered to the model; none on the last round. */
  tools: Record<string, unknown>[];
  /** The model's instructions for this round. */
  instructions: string;
  /** To send back with the next turn. */
  continuation: string | null;
  /** Why it goes no further; empty while it may. */
  stop: string;
  /** The writes offered that this person runs only with a manager's approval, by operation name: the model says so before their card, and what it wrote beside them is kept with that card. */
  approvable: string[];
}

export interface AssistantUsageOut {
  /** Messages used this month. */
  used: number;
  /** Messages of the month in the plan; 0: the plan has no assistant. */
  limit: number;
  /** When the allowance comes back (UTC); none for a demo. */
  resets_at: string | null;
  /** A demo's allowance, which does not come back. */
  demo: boolean;
}

export interface AvatarIn {
  /** image/jpeg, image/png or image/webp. */
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  /** The photo, in base64 (2 MB at most). */
  data_base64: string;
}

export interface AvatarOut {
  /** Where this hub serves the photo; empty without one. */
  avatar_url: string;
}

export interface BadgeSetIn {
  /** The ``id`` of a person of ``base.person.list``. */
  person: string;
  /** The card's number, as the reader types it (4 to 64 characters). */
  badge: string;
}

export interface BellCounterOut {
  /** «<app>.<counter>», or «base.failed_events». */
  key: string;
  /** The app that counts it, by id. */
  app: string;
  /** How many, always above zero. */
  count: number;
  /** The screen that deals with them. */
  route: string;
  /** What it counts, in the person's language. */
  label: string;
  /** Its icon, an Iconify name. */
  icon: string;
  /** How grave it is; the gravest goes first. */
  severity: 'danger' | 'warning' | 'info';
  /** Its heading, with its number, in the person's language. */
  title: string;
  /** One sentence with the consequence; none when the counter says none. */
  body: string | null;
  /** The label of the button that leads to its route. */
  action_label: string;
  /** Its deadline, ISO 8601 with its UTC offset; none when it has none. */
  due: string | null;
}

export interface BellCountersOut {
  /** The counters above zero this person may see, gravest first. */
  counters: BellCounterOut[];
  /** Seconds after which the bell reads its counters again, for one whose figure moves as time passes; none: only when something changes. */
  refresh_every: number | null;
}

export interface BlueprintAppOut {
  /** The app's id. */
  id: string;
  /** The app's name as the person reads it. */
  label: string;
}

export interface BlueprintAppSummaryOut {
  /** The app's id. */
  id: string;
  /** The app's name as the person reads it. */
  label: string;
  /** «on»; «turns_on»: off in this hub, the load turns it on first (with the apps it needs) and then loads it; «inactive»: off and left off (only its data names it, the plan gives no right to it or the app does not go on in this business), nothing of it loads; «unknown»: this hub does not have it. */
  status: 'on' | 'turns_on' | 'inactive' | 'unknown';
  /** What it brings of this app, by dataset. */
  datasets: BlueprintDatasetOut[];
}

export interface BlueprintDatasetOut {
  /** «<app>.<what>»: a dataset, e.g. «inventory.product». */
  key: string;
  /** The dataset's name, in the person's language. */
  label: string;
  /** How many rows it has. */
  rows: number;
  /** Personal data: it travels in a backup only. */
  personal: boolean;
  /** False: it is left out of this load (personal data in a template). */
  travels: boolean;
}

/** What an export takes, flat, as a query string: the apps it registers, the ones whose data travels and, of those, which datasets (an app none of whose datasets is named takes all of them). */
export interface BlueprintExportIn {
  /** The name of the file and of the blueprint. */
  name: string;
  /** The language of its texts (a code: «es»). */
  language: string;
  /** «backup» (this business, its customers too) or «template» (to share: never personal data). */
  purpose: 'backup' | 'template';
  /** Apps on in this hub it registers. */
  apps?: string[];
  /** Of those apps, the ones whose data travels too. */
  data?: string[];
  /** Of those, the datasets chosen; an app none of whose datasets is named takes all. */
  datasets?: string[];
}

export interface BlueprintFileOut {
  /** The file's name. */
  filename: string;
  /** The file's type. */
  content_type: string;
  /** The file itself, in base64. */
  content_base64: string;
}

export interface BlueprintImportIn {
  /** «<vertical>.<language>» of the catalogue. */
  template?: string;
  /** A .blueprint.zip in base64 (20 MB at most); from the chat, the name of the one the person attached. */
  file_base64?: string;
  /** The apps to load; none = every app of the blueprint. */
  apps?: string[] | null;
  /** A load that did not go in whole: load again what did not, from the same template. */
  retry_of?: string | null;
}

export interface BlueprintListOut {
  /** One per kind of business, in the business's language (the person's when it has none; English when a kind of business has none in it): the hub's country first, then the hub's vertical. */
  templates: TemplateOut[];
  /** Nothing a template brings is in the business yet (the Home offers one). */
  empty: boolean;
}

export interface BlueprintPartOut {
  /** «<app>.<what>»: a dataset, e.g. «inventory.product». */
  key: string;
  /** The dataset's name, in the person's language. */
  label: string;
  /** How many rows it has. */
  rows: number;
}

/** A template of the catalogue or a .blueprint.zip of the person, exactly one of them. */
export interface BlueprintSourceIn {
  /** «<vertical>.<language>» of the catalogue. */
  template?: string;
  /** A .blueprint.zip in base64 (20 MB at most); from the chat, the name of the one the person attached. */
  file_base64?: string;
}

export interface BlueprintSummaryOut {
  /** The blueprint's name. */
  name: string;
  /** The language of its texts. */
  language: '' | 'es' | 'en';
  /** ISO 3166 code: the country its taxes and prices are for. */
  country: string;
  /** backup (one business, its customers too) or template (to share, never personal data). */
  purpose: 'backup' | 'template';
  /** When the file was made; empty for a template of the catalogue. */
  created_at: string;
  /** The template's version; empty for a file. */
  version: string;
  /** catalog: a template of the catalogue; file: a file uploaded. */
  source: 'catalog' | 'file';
  /** Its apps, with what of each would load here. */
  apps: BlueprintAppSummaryOut[];
  /** Parts of the file this hub never loads (people, fiscal data…). */
  dropped: string[];
}

/** A round of the model: the whole conversation, the instructions, the index of the operations and the tools, all made by the browser. */
export interface BrowserTurnIn {
  /** The whole conversation, oldest first, in the chat format of role and content. */
  messages: Record<string, unknown>[];
  /** The model's instructions, as the browser made them. */
  instructions: string;
  /** The index of the operations the model may read about, one line per app. */
  index: string;
  /** The browser's own tools and those of the open page. */
  page_tools?: AssistantPageToolIn[];
  /** What the open page said of itself when the person sent the message, by the tool that says it. */
  page_now?: Record<string, unknown>;
  /** The previous round's continuation. */
  continuation?: string | null;
}

/** The round made ready (the route streams it, ``text/event-stream``). The Hub ran nothing and nothing waits. */
export interface BrowserTurnOut {
  /** The conversation for the gateway. */
  messages: Record<string, unknown>[];
  /** The tools' results to keep in the conversation. */
  append: Record<string, unknown>[];
  /** What ran in this turn, for its receipts. */
  executed: AssistantExecutedOut[];
  /** The card of the write that waits for a yes. */
  confirm: AssistantCardOut | null;
  /** The tools asked for that still wait, to send back. */
  pending: AssistantCallIn[];
  /** The tools offered to the model; none on the last round. */
  tools: Record<string, unknown>[];
  /** The model's instructions for this round. */
  instructions: string;
  /** To send back with the next turn. */
  continuation: string | null;
  /** Why it goes no further; empty while it may. */
  stop: string;
  /** The writes offered that this person runs only with a manager's approval, by operation name: the model says so before their card, and what it wrote beside them is kept with that card. */
  approvable: string[];
  /** The index of the operations, as it goes to the model this round. */
  index: string;
}

export interface BusinessLogoOut {
  /** The logo's file; empty = none. */
  id: string;
  /** Where the business's own address serves the logo; empty = none. */
  url: string;
  /** Where it serves the logo as it prints, in black and white; empty = none. */
  print_url: string;
}

export interface BusinessMoney {
  /** The ISO 4217 code of the business's currency. */
  currency: string;
  /** How many decimals its amounts carry. */
  decimals: number;
}

/** ``base.business.get``: the business as the SaaS registered it, each value named in the person's language. */
export interface BusinessOut {
  /** The business's name (on ERPlora's own hub, its issuer's legal name); empty in a demo. */
  name: string;
  /** ISO 3166-1 alpha-2; empty in a demo. It no longer changes once the business is ready. */
  country: string;
  /** The country's name, in the person's language. */
  country_name: string;
  /** IANA time zone: the business's clock (the deployment's when it has none). */
  timezone: string;
  /** The business's language: the one of whoever has not chosen their own. */
  language: '' | 'es' | 'en';
  /** The language's name, in the person's language. */
  language_name: string;
  /** ISO 4217: the one the business's country pays in (the euro without a country). */
  currency: string;
  /** «EUR · Euro»: the code and its name. */
  currency_label: string;
  /** Decimals of the currency: amounts come in its smallest unit. */
  currency_decimals: number;
  /** A demo has no business on erplora.com: nothing to change there. */
  demo: boolean;
  /** The business's settings on erplora.com, where an owner or an administrator changes its name, time zone and language; empty in a demo and on ERPlora's own hub. */
  settings_url: string;
  /** Where the business's own address serves its logo; empty = none. */
  logo_url: string;
  /** Where the business's own address serves its logo as the receipt printer prints it, in black and white; empty = none. */
  logo_print_url: string;
}

export interface CatalogImageOut {
  /** What a product or a service keeps to show it: catalog:<folder>/<name>. */
  reference: string;
  /** Its folder of the library. */
  folder: string;
  /** Its file's name in the folder, without the extension. */
  name: string;
  /** What it shows, in the reader's language. */
  title: string;
  /** Where the Hub serves it. */
  url: string;
}

export interface CatalogImagePage {
  /** The images of this page, the best match first. */
  rows: CatalogImageOut[];
  /** How many images match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The images skipped before this page. */
  offset: number;
}

export interface CatalogImageRefIn {
  /** The image's reference: catalog:<folder>/<name>. */
  reference: string;
}

export interface CatalogImageSearchIn {
  /** What the image shows, as the product or the service is called, in Spanish or English («café con leche», «women's haircut»); empty: the whole library by title. */
  query?: string;
  /** Only this folder of the library: beauty_body, beauty_hair, fitness, hospitality, retail or wellness_spa. */
  folder?: string | null;
  /** How many images to return (1 to 100). */
  limit?: number;
  /** How many images to skip, to read the next pages. */
  offset?: number;
}

/** The business's capacity: what it does at once in its database against what it really has. */
export interface ConnectionsUsageOut {
  /** The most connections at once today; None: not measured today yet. */
  peak_today: number | null;
  /** What it really has at once: what its plan includes or, if less, what the service gives. None: the plan is not known. */
  limit: number | null;
  /** The times in the last 7 days somebody got an error because there was no room; None: never counted yet. */
  busy_last_7_days: number | null;
  /** Since which day of the business they are counted, when that is less than the 7 days; otherwise None. */
  busy_since: string | null;
  /** Whether a bigger plan would give it more at once. */
  bigger_plan_gives_more: boolean;
}

/** Where the currency of the amounts beside a datum is: in its record or, with no read, in the datum itself. */
export interface CurrencyRead {
  /** The read, by its operation's name; empty when the datum itself is the currency. */
  read: string;
  /** The datum of the read that takes the value. */
  param: string;
  /** The datum of the read's answer that is the currency. */
  code: string;
}

export interface CustomFieldDeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface CustomFieldEntitiesOut {
  /** The records that take custom fields. */
  entities: CustomFieldEntityOut[];
}

export interface CustomFieldEntityOut {
  /** The records, as a field names them: customer.customer. */
  entity: string;
  /** What their screen calls them. */
  label: string;
}

export interface CustomFieldIn {
  /** The field's name, unique among the active fields of those records. */
  name: string;
  /** Its type: text, number, date, boolean, select or textarea. */
  field_type?: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';
  /** The choices of a select field. */
  options?: string[];
  /** Whether every record must have a value when saved in full. */
  is_required?: boolean;
  /** Its place on the record, lowest first. */
  sort_order?: number;
  /** The records it is a field of, as base.record_field.entities names them (customer.customer: the customers). */
  entity: string;
}

export interface CustomFieldListIn {
  /** Only the fields of these records. The records it is a field of, as base.record_field.entities names them (customer.customer: the customers). */
  entity?: string | null;
  /** Text to look for in the name. */
  search?: string | null;
  /** Only fields of this type. */
  field_type?: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea' | null;
  /** Only required (true) or optional (false) fields. */
  is_required?: boolean | null;
  /** Only active (true) or inactive (false) fields. */
  is_active?: boolean | null;
  /** The column to order by; the id breaks ties. */
  sort?: 'name' | 'field_type' | 'is_required' | 'sort_order' | 'is_active';
  /** Order from the highest to the lowest (Z to A). */
  descending?: boolean;
  /** How many rows to return, at most 100. */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface CustomFieldPage {
  /** The rows of this page. */
  rows: CustomFieldRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** How many rows were skipped. */
  offset: number;
}

export interface CustomFieldPatchIn {
  /** The field's id. */
  id?: string | null;
  /** The field's current name, when the id is not known. */
  field?: string | null;
  /** The new name. */
  name?: string | null;
  /** The new type; not possible once records have values. */
  field_type?: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea' | null;
  /** The new choices of a select field. */
  options?: string[] | null;
  /** Whether it is required. */
  is_required?: boolean | null;
  /** The new place on the record. */
  sort_order?: number | null;
  /** Whether the field is shown on the records. */
  is_active?: boolean | null;
}

/** A field by its ``id`` or by its name (``field``); the id wins. */
export interface CustomFieldRefIn {
  /** The field's id. */
  id?: string | null;
  /** The field's current name, when the id is not known. */
  field?: string | null;
}

export interface CustomFieldRow {
  /** The field's id. */
  id: string;
  /** The records it is a field of, as base.record_field.entities names them (customer.customer: the customers). */
  entity: string;
  /** Name. */
  name: string;
  /** Type. */
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';
  /** The choices of a select field. */
  options: string[];
  /** Whether it is required. */
  is_required: boolean;
  /** Place on the record. */
  sort_order: number;
  /** Whether it is shown on the records. */
  is_active: boolean;
}

/** The size of the business's own database, as the last night measured it. */
export interface DatabaseUsageOut {
  /** Its size in bytes; None before the first night measured it. */
  bytes: number | null;
  /** The day it was measured, in the business's time zone; None before the first night. */
  day: string | null;
}

export interface DatasetCountOut {
  /** «<app>.<what>»: a dataset, e.g. «inventory.product». */
  key: string;
  /** The dataset's name, in the person's language. */
  label: string;
  /** How many rows it has. */
  rows: number;
  /** Personal data: it travels in a backup only. */
  personal: boolean;
}

export interface DatasetListOut {
  /** By name. */
  apps: AppDatasetsOut[];
}

export interface DatasetLoadOut {
  /** «<app>.<what>»: the dataset. */
  key: string;
  /** The dataset's name, in the person's language. */
  label: string;
  /** applied; partial; already (it was there); failed; empty (nothing to copy); discarded (personal data in a template). */
  status: 'applied' | 'partial' | 'already' | 'failed' | 'empty' | 'discarded';
  /** Rows the blueprint brings. */
  rows: number;
  /** Rows it created. */
  created: number;
  /** Rows already there: left as they were. */
  already: number;
  /** Rows that could not be created. */
  failed: number;
  /** What went wrong, the first ones, in the person's language. */
  problems: string[];
}

/** A datum as the screens say it; a list, by what each of its items is. */
export interface DatumWords {
  /** Its name, in the person's language. */
  label: string;
  /** An amount, in the minor unit of its currency. */
  money: boolean;
  /** A figure that may carry decimals. */
  number: boolean;
  /** Never to be shown. */
  secret: boolean;
  /** The name of each value of a closed list, by its code. */
  options: Record<string, string>;
  /** The read that names the record it takes; null for no record. */
  refers: RecordRead | null;
  /** Where the currency of its amounts is; null: the business's. */
  currency: CurrencyRead | null;
  /** The data of an object, by their names. */
  fields: Record<string, DatumWords>;
  /** Never on the card: the key of an attempt or a datum of the system. */
  hidden: boolean;
  /** The datum beside it that names the operation whose words say this object. */
  input_of: string | null;
}

export interface DeviceByIdIn {
  /** The device's id, as the list of devices gives it. */
  id: string;
}

export interface DeviceCurrentOut {
  /** Whether someone entered this hub with an account from this browser. */
  known: boolean;
  /** shared: a till many use, with the PIN pad when the business asks for it; personal: one person's, without the PIN pad and with longer sessions. */
  mode: 'shared' | 'personal';
  /** Who chose the mode; empty while it is the factory one. */
  mode_set_by: string;
  /** When the mode was chosen, ISO 8601; null while it is the factory one. */
  mode_set_at: string | null;
}

export interface DeviceListOut {
  /** The last used first. */
  devices: DeviceOut[];
  /** How many of them «Remove the unused» would remove. */
  unused: number;
}

export interface DeviceModeIn {
  /** shared: a till many use, with the PIN pad when the business asks for it; personal: one person's, without the PIN pad and with longer sessions. */
  mode: 'shared' | 'personal';
}

export interface DeviceNoticeOut {
  /** «<app>.<notice>». */
  key: string;
  /** The app that tells it, by id. */
  app: string;
  /** The id of what happened, as the module's row says it. */
  id: string;
  /** The instant it happened, as the module's row says it: with key and id, told once. */
  at: string;
  /** Its title, in the person's language. */
  title: string;
  /** Empty when none of its parts is filled in. */
  body: string;
  /** The screen a tap opens; empty when a field of it is empty. */
  route: string;
}

export interface DeviceOut {
  /** The device's id. */
  id: string;
  /** The one the business gave it; empty when it has none. */
  name: string;
  /** «Chrome · Android»: how it is recognised before it has a name. */
  agent: string;
  /** How Devices tells it apart: its name or, with none, what it is, and «The one you are using» when it is the one in hand; empty when it has neither a name nor a browser it knows. */
  label: string;
  /** shared: a till many use, with the PIN pad when the business asks for it; personal: one person's, without the PIN pad and with longer sessions. */
  mode: 'shared' | 'personal';
  /** The one the person who asks is using. */
  current: boolean;
  /** Someone used it in the last 5 minutes, or it has the hub open and connected (a screen that only looks, like Kitchen's), on a session still open. */
  in_use: boolean;
  /** When its open session ends, if it has one. */
  session_until: string | null;
  /** Its last activity or its last entry, whichever came later; also while its session is still open. */
  last_used_at: string;
  /** When someone last entered on it: with their account, a PIN or a badge. */
  last_entry_at: string;
  /** The name of whoever entered on it last. */
  last_user: string;
  /** When the hub first knew it. */
  created_at: string;
  /** Nobody entered on it in 30 days and it is not the one in hand. */
  unused: boolean;
}

export interface DevicePruneOut {
  /** Devices removed. */
  removed: number;
}

export interface DeviceRemoveOut {
  /** Devices removed: always 1; one no longer registered is not found. */
  removed: number;
  /** It was the device of the person who removed it: their session ended too. */
  yours: boolean;
}

export interface DeviceRenameIn {
  /** The device's id, as the list of devices gives it. */
  id: string;
  /** «Bar», «Kitchen»: 60 characters at most once trimmed. */
  name: string;
}

/** The last events between apps of the hub of the request. */
export interface EventListIn {
  /** Only those holding this text, as System › Logs searches. */
  search?: string | null;
  /** Only the events of this level. */
  level?: 'info' | 'warning' | 'error' | null;
}

export interface EventListOut {
  /** The last events, newest first. */
  entries: EventLogEntryOut[];
}

/** An event between apps as System › Logs shows it: when, how it went and where it went; never its content. */
export interface EventLogEntryOut {
  /** The event's id. */
  id: string;
  /** When it happened, ISO 8601 with its UTC offset. */
  at: string;
  /** info: delivered, waiting or nobody listens; warning: a delivery being tried again; error: a delivery given up on. */
  level: 'info' | 'warning' | 'error';
  /** The event in the person's words; its own name when nobody wrote them. */
  label: string;
  /** The event's own name, for whoever has to look it up. */
  name: string;
  /** The app that recorded it, by id. */
  app: string;
  /** That app's name as the business knows it. */
  app_name: string;
  /** What happened to it, in the person's language. */
  detail: string;
}

export interface FailedEventCountOut {
  /** How many failed events went back to the queue. */
  count: number;
}

export interface FailedEventDiscardIn {
  /** The delivery's id, as the list of failed events gives it. */
  id: string;
  /** Why it is discarded, optional: kept with who and when. */
  reason?: string;
}

/** A failed event of the hub of the request, by its id. */
export interface FailedEventIn {
  /** The delivery's id, as the list of failed events gives it. */
  id: string;
}

/** A page of the failed events of the hub of the request, newest first. */
export interface FailedEventListIn {
  /** How many to return (1 to 100). */
  limit?: number;
  /** How many to skip, to read the next pages. */
  offset?: number;
}

export interface FailedEventListOut {
  /** The page asked, newest first. */
  items: FailedEventOut[];
  /** How many failed events the business has, beyond this page. */
  total: number;
}

/** A delivery the relay gave up on: which event, from which app to which, how many attempts and the last error. */
export interface FailedEventOut {
  /** The delivery's id: what is resent or discarded. */
  id: string;
  /** The event's id. */
  event_id: string;
  /** The event in the person's words; its own name when nobody wrote them. */
  label: string;
  /** The event's own name, for whoever has to look it up. */
  name: string;
  /** The app that recorded the event, by id. */
  source_app: string;
  /** That app's name as the business knows it. */
  source_app_name: string;
  /** The app it was for, by id. */
  target_app: string;
  /** That app's name as the business knows it. */
  target_app_name: string;
  /** From which app to which, in the person's words. */
  route: string;
  /** How many times it was tried. */
  attempts: number;
  /** When the event happened, ISO 8601 with its UTC offset. */
  occurred_at: string;
  /** The start of the last error, as the app said it; it may carry a customer's data. */
  last_error: string;
  /** false when the app it was for is no longer on in the business: resending it would fail again. */
  retryable: boolean;
}

export interface FailedEventOutId {
  /** The delivery's id. */
  id: string;
}

export interface FileCanOut {
  /** The person may upload, make folders and rename. */
  upload: boolean;
  /** The person may delete; moving takes both. */
  delete: boolean;
}

export interface FileCrumbOut {
  /** The folder's path. */
  path: string;
  /** The folder's name. */
  name: string;
}

export interface FileDeleteIn {
  /** The file or folder to delete, «Facturas/marzo.pdf». */
  path: string;
}

export interface FileDeletedOut {
  /** What was deleted. */
  path: string;
  /** It was a folder, deleted with everything in it. */
  folder: boolean;
}

export interface FileFolderCreateIn {
  /** A path in the business's files, «Facturas/2026»; empty: the root. */
  parent?: string;
  /** The new folder's name, «Facturas»; 100 characters at most. */
  name: string;
}

export interface FileFolderOut {
  /** The folder's path. */
  path: string;
  /** The folder's name. */
  name: string;
  /** The folders inside it. */
  children: FileFolderOut[];
}

export interface FileItemOut {
  /** Its path in the business's files. */
  path: string;
  /** Its name. */
  name: string;
  /** Bytes. */
  size: number;
  /** When it last changed, ISO 8601; null when not known. */
  modified: string | null;
  /** The type it is read with. */
  content_type: string;
  /** How the files screen shows it: image, pdf, text, table, json, audio, video, or empty (downloaded). */
  preview: 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';
  /** In an app's folder: the screen of the record the file belongs to. */
  opens: string;
  /** In an app's folder: the app's read that gives the file's bytes, and what it takes. */
  read: FileReadByOut | null;
}

export interface FileListIn {
  /** A path in the business's files, «Facturas/2026»; empty: the root. */
  folder?: string;
  /** The app whose folder is listed (`expense`), read only; empty: the business's files. */
  shown_by?: string;
}

/** ``base.file.list``: every folder of the business (a tree), and the files of the folder open. */
export interface FileListOut {
  /** The open folder's path; empty: the root. */
  folder: string;
  /** From the root to the open folder, the root itself left out. */
  crumbs: FileCrumbOut[];
  /** Every folder of the business, as a tree. */
  folders: FileFolderOut[];
  /** The files of the open folder. */
  files: FileItemOut[];
  /** The space used and the plan's limit. */
  space: FileSpaceOut;
  /** What the person may do with them. */
  can: FileCanOut;
  /** The app whose folder this is; empty: the business's own files. */
  app: string;
  /** The folders the apps on show this person, read only, beside the business's own. */
  app_folders: AppFolderOut[];
}

export interface FileMoveIn {
  /** The file or folder to move, «marzo.pdf». */
  path: string;
  /** A path in the business's files, «Facturas/2026»; empty: the root. */
  to?: string;
}

export interface FileOut {
  /** Its path in the business's files. */
  path: string;
  /** Its name. */
  name: string;
  /** Bytes. */
  size: number;
  /** Its type. */
  content_type: string;
  /** How the files screen shows it; empty: it is downloaded. */
  preview: 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';
}

export interface FilePathOut {
  /** Its path now. */
  path: string;
  /** Its name now. */
  name: string;
}

export interface FileReadByOut {
  /** The read, by its operation's name. */
  operation: string;
  /** What it takes. */
  params: Record<string, string>;
}

export interface FileReadIn {
  /** The file's path, «Facturas/marzo.pdf». */
  path: string;
  /** Shown in the page rather than downloaded, when its type is safe to show. */
  inline?: boolean;
}

export interface FileRecentIn {
  /** Part of the file's name, in any folder, without minding capitals or accents («makro»); empty: the newest files. */
  search?: string;
}

/** A file of ``base.file.recent``: where it is, its size, its date and its type. */
export interface FileRecentItemOut {
  /** Its path in the business's files. */
  path: string;
  /** Its name. */
  name: string;
  /** Bytes. */
  size: number;
  /** When it last changed, ISO 8601; null when not known. */
  modified: string | null;
  /** Its type. */
  content_type: string;
}

/** ``base.file.recent``: the newest files of every folder of the business, or those with the search in their name, 50 at most. */
export interface FileRecentOut {
  /** The newest first, 50 at most. */
  files: FileRecentItemOut[];
}

export interface FileRenameIn {
  /** The file or folder to rename, «Facturas/marzo.pdf». */
  path: string;
  /** Its new name (a name, never a path), «abril.pdf». */
  name: string;
}

export interface FileSavedOut {
  /** Its path in the business's files. */
  path: string;
  /** The name it was kept with: the one asked for, or «name (1).ext» when that was taken. */
  name: string;
  /** Bytes. */
  size: number;
}

export interface FileSpaceOut {
  /** Bytes the business's files and its apps' take. */
  used_bytes: number;
  /** Bytes the plan includes; null: no limit. */
  limit_bytes: number | null;
}

export interface FileUploadIn {
  /** A path in the business's files, «Facturas/2026»; empty: the root. */
  folder?: string;
  /** The file's name, «marzo.pdf»; a taken one becomes «marzo (1).pdf». */
  name: string;
  /** The file in base64, 25 MB at most; from the chat, the name of the one the person attached. */
  content_base64: string;
}

/** What the business's files and those of its apps take up, as the last night measured it, against its plan. */
export interface FilesUsageOut {
  /** What they take up, in bytes; None before the first night measured it. */
  bytes: number | null;
  /** The day it was measured, in the business's time zone; None before the first night. */
  day: string | null;
  /** The space the plan includes, in bytes; None: no limit, or the plan is not known. */
  limit: number | null;
  /** How much of that space they take up; None without a limit or a figure. */
  percent: number | null;
  /** Within the limit, close to it (from 80 %) or reached; None without a limit or a figure. */
  status: 'within' | 'near' | 'full' | null;
}

export interface Grantor {
  /** Their name, never how to reach them. */
  name: string;
}

/** Who can give this person a screen it may not open: by name only, never how to reach them. */
export interface GrantorsOut {
  /** From the top role down; empty when nobody outranks the person. */
  grantors: Grantor[];
}

export interface HealthItemOut {
  /** The app's label: one item per app. */
  key: string;
  /** The app, by id. */
  app: string;
  /** ok: it works; no_signal: it is set up but does not answer; not_configured: it is not set up; unknown: it could not be checked (never ok, and nothing for the person to do). */
  state: 'ok' | 'no_signal' | 'not_configured' | 'unknown';
  /** What the app says of that state, in the person's language. */
  title: string;
  /** What fixes it, for no_signal and not_configured; null otherwise. */
  action: string | null;
  /** The screen of the app where it is fixed, with the action; null otherwise. */
  route: string | null;
}

export interface HealthListOut {
  /** One per app on that says how it is; empty for anybody else. */
  items: HealthItemOut[];
}

/** How a task is done: its title, the tabs or screens it happens on, its steps and what happens if it fails, in markdown; ``videos``, the YouTube video ids of its short videos, none when it has no videos. Of the Hub's own screens, only what the person may do. ``tools``, only of a task asked for alone: the operations that do it among the ones this person may use, each with ``__`` in place of its dots. */
export interface HelpFlowOut {
  /** The task's id, to read it alone. */
  id: string;
  /** The task, in the help's language. */
  title: string;
  /** The screens it happens on, by their id. */
  screens: string[];
  /** Its steps, in markdown. */
  steps: string;
  /** What happens if it fails, in markdown. */
  failure: string;
  /** The YouTube ids of its short videos; none without videos. */
  videos: string[];
  /** Only of a task asked for alone: the tools of the assistant this person has that do it. */
  tools: string[];
}

/** One tab of the module (its menu entry) or one of the Hub's own screens the person can see (its route, the parameters unread, with the hash of its tab) and, in ``text``, the summary of its section of the WORKBOOK (what goes before the section's first window), in markdown. */
export interface HelpScreenOut {
  /** The screen's id: its menu entry's, or the Hub screen's. */
  id: string;
  /** Its title, in the help's language. */
  title: string;
  /** Its address in the app. */
  path: string;
  /** What the screen is for, in markdown. */
  text: string;
}

export interface HubDumpLinkIn {
  /** The copy's id (base.hub.dumps). */
  id: string;
}

export interface HubDumpLinkOut {
  /** A link that downloads the copy, for 15 minutes. */
  url: string;
  /** When the link stops working, ISO 8601 with its UTC offset. */
  expires_at: string;
}

export interface HubDumpOut {
  /** The copy's id. */
  id: string;
  /** reset: made before a reset; offboarding: made when the business left. */
  kind: 'reset' | 'offboarding';
  /** When it was made, ISO 8601 with its UTC offset. */
  created_at: string;
  /** Its size in bytes. */
  bytes: number;
}

/** ``base.hub.dumps``: the copies of the business's data (newest first) and its last reset. */
export interface HubDumpsOut {
  /** How the last reset went; null when there was none. */
  reset: ResetStateOut | null;
  /** The copies, newest first. */
  dumps: HubDumpOut[];
}

export interface HubResetIn {
  /** The sections (apps) to empty. */
  apps?: string[];
  /** The business's name, typed exactly. */
  confirm?: string;
  /** True: only the plan, nothing is removed. */
  dry_run?: boolean;
}

export interface HubResetOut {
  /** Only the plan: nothing was asked. */
  dry_run: boolean;
  /** What to type to confirm: the business's name (its address without one). */
  confirm_with: string;
  /** The apps with rows: what each one would lose. */
  sections: ResetSectionOut[];
  /** Always empty: the worker empties the sections after copying the data (base.hub.dumps says how it went). */
  apps: RemovalOut[];
  /** planned: only the plan (dry_run). copying: asked; the business's data is being copied, then the sections chosen are emptied. */
  status: 'planned' | 'copying';
}

export interface HubUserGetIn {
  /** The person's id in the business's database. */
  id: string;
}

export interface HubUserOut {
  /** The person's id in the business's database. */
  id: string;
  /** Their name, else their email, else how the Hub knows them. */
  name: string;
}

export interface ImageUploadIn {
  /** The image's file name. */
  filename: string;
  /** image/jpeg, image/png or image/webp. */
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  /** The file, in base64 (5 MB at most). */
  data_base64: string;
}

/** A load of this business, by its id. */
export interface ImportIdIn {
  /** The load's id, as the list of loads gives it. */
  id: string;
}

export interface ImportListOut {
  /** Newest first, at most the last 50. */
  imports: ImportOut[];
  /** The last load, when it did not go in whole and was not undone: shown before the catalogue. */
  unfinished: ImportOut | null;
}

export interface ImportOut {
  /** The load's id. */
  id: string;
  /** The blueprint's name. */
  name: string;
  /** catalog: a template of the catalogue; file: a file uploaded. */
  source: 'catalog' | 'file';
  /** «<vertical>.<language>» of a template; empty for a file. */
  template_key: string;
  /** complete: all went in; partial: some did not; failed: nothing did. */
  status: 'complete' | 'partial' | 'failed';
  /** When it was loaded, ISO 8601 with its UTC offset. */
  created_at: string;
  /** Who loaded it, by name. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Rows it created. */
  rows: number;
  /** Its rows were removed. */
  undone: boolean;
  /** It created rows and was not undone. */
  undoable: boolean;
  /** What did not go in can be loaded again. */
  retry: boolean;
  /** Why it cannot be retried: «file» (uploaded by hand), «version_gone» (the template changed), «complete» (nothing missing), «undone», «waiting» (an app is being set up: what is missing comes by itself). */
  retry_blocked: '' | 'file' | 'version_gone' | 'complete' | 'undone' | 'waiting';
  /** How each app and dataset went. */
  report: LoadReportOut;
}

/** A load to undo: the rows it created go. */
export interface ImportUndoIn {
  /** The load's id, as the list of loads gives it. */
  id: string;
}

export interface ImportUndoOut {
  /** The load undone. */
  id: string;
  /** What went, app by app. */
  apps: RemovalOut[];
}

export interface LimitOut {
  /** How much is in use; null when the Hub does not count it, never a made-up figure. */
  used: number | null;
  /** The plan's limit; null when it has none or the plan is not known. */
  limit: number | null;
}

export interface ListExportIn {
  /** The list's read, by its name («sale.sale.list»). */
  operation?: string;
  /** Its filters, its search and its order as the list takes them, as a JSON object; its pages are the download's own. */
  params?: string;
  /** Excel (xlsx), PDF or CSV. */
  format: 'xlsx' | 'pdf' | 'csv';
  /** The list's name: the file's and its heading's. */
  title?: string;
  /** The table's columns, in its order, as a JSON list of {key, label, options}. */
  columns?: string;
  /** Each filter set, as the list shows it («Payment: Card»), for the heading of a PDF. */
  shown?: string[];
}

export interface ListExportOut {
  /** The file's name: the list's title and the day. */
  filename: string;
  /** The file's type: an Excel, a PDF or a CSV. */
  content_type: string;
  /** How many rows of the list it holds; none when its app's own export says not. */
  rows: number | null;
  /** The file, in base64. */
  content_base64: string;
}

export interface LoadReportOut {
  /** complete: all went in; partial: some did not; failed: nothing did. */
  status: 'complete' | 'partial' | 'failed';
  /** How each app went. */
  apps: AppLoadOut[];
  /** Parts of the file this hub never loads. */
  dropped: string[];
}

export interface LocationListOut {
  /** The default first, then by name. */
  locations: LocationOut[];
}

export interface LocationOut {
  /** The location's id. */
  id: string;
  /** Its name; the default «Main» in the reader's language while it keeps that name. */
  name: string;
  /** The place the business works in unless another one is chosen. */
  is_default: boolean;
  /** Still in use; false for one no longer used, kept for the record. */
  is_active: boolean;
}

export interface NoticeListOut {
  /** The newest first. */
  notices: DeviceNoticeOut[];
  /** «<app>.<notice>» of every notice this person hears, told or not: with none, nothing to ask for. */
  sources: string[];
}

/** A write and the data it would run with. */
export interface OperationCheckIn {
  /** The operation's name, as the index says it. */
  operation: string;
  /** The data the write would be called with. */
  input: Record<string, unknown>;
}

export interface OperationCheckOut {
  /** Why the write would do nothing; none when nothing is known against it. */
  refused: OperationRefusal | null;
  /** The data of the card in the words of the write's app, with the ones it works out (the change of a charge in cash); none when the write is refused or its app says none of its own. */
  said: AssistantFieldOut[] | null;
}

/** An app, and which of its operations. */
export interface OperationDescribeIn {
  /** The app's id, as the index starts its line. */
  app: string;
  /** The operations to read, as the index names them. Empty: all of the app's. */
  operations?: string[];
}

export interface OperationDescribeOut {
  /** The contract of each operation by its name: what it is for and the JSON Schema of its data. */
  operations: Record<string, Record<string, unknown>>;
  /** What was not told, and why. */
  notes: string[];
  /** The other operations of the app, to name the ones needed, as the index marks them and followed by what each is for when its description says it: `combo.combo.renew! — Change the dishes of a menu…`. */
  choose_from: string[];
}

/** The same words in both languages of the manuals: the action and the thing it is done to, with their synonyms. */
export interface OperationFindIn {
  /** The words in English. */
  english: string;
  /** The same words in Spanish. */
  spanish: string;
}

export interface OperationFindOut {
  /** The contract of the ones that fit best, by name: what each is for and the JSON Schema of its data. */
  operations: Record<string, Record<string, unknown>>;
  /** The tasks of the manual that fit best: the id of each in the help of its app, its title and the operations it calls, in order. */
  tasks: string[];
  /** Others that may fit, the best first, `!` on the ones that write, each with what it is for. */
  choose_from: string[];
}

export interface OperationIndexOut {
  /** A line per app that is on, with its operations by entity, `!` on the ones that write and `[help]` on the apps with a help. */
  index: string;
}

/** A datum of an operation that names a record, and its value. */
export interface OperationNameIn {
  /** The operation's name, as the index says it. */
  operation: string;
  /** The datum, by its path in the data: `payments.method`. */
  datum: string;
  /** What the datum says of the record: its id, its number or its name; a datum that is an object, as JSON. */
  value: string;
  /** The data of its own object, as JSON: the ones its record is read with, as its words say. */
  beside?: string;
}

export interface OperationNameOut {
  /** The record's name, as the person reads it; none when it cannot be read. */
  name: string | null;
}

/** A write and the data it would be sent with. */
export interface OperationPreviewIn {
  /** The operation's name, as the index says it. */
  operation: string;
  /** The data the write would be sent with, as JSON. */
  input: string;
}

export interface OperationPreviewOut {
  /** What the write will do, datum by datum as its card says it (name, label, kind and value), read for the person by the read its app declares; none when its app declares no preview. */
  preview: AssistantFieldOut[] | null;
}

export interface OperationReachOut {
  /** Whom the assistant serves and the writes of the apps on that their role does not let them run, by who can; empty for a caller that is no person of the business. */
  told: string;
  /** Those writes, by name: the page shows no card for one. */
  denied: string[];
}

export interface OperationRefusal {
  /** `refused` when the person may not do it, `error` otherwise. */
  outcome: 'error' | 'refused';
  code: string;
  /** Why, in the person's language. */
  message: string;
  /** What is wrong with each datum, by its name. */
  fields: Record<string, string> | null;
  /** The write that does the same with a manager's approval, when this person may ask for it. */
  approved_as: string | null;
}

/** An operation, by its name. */
export interface OperationWordsIn {
  /** The operation's name, as the index says it. */
  operation: string;
}

export interface OperationWordsOut {
  /** High when its app declares it dangerous: the person types to confirm it. */
  risk: 'normal' | 'high';
  /** Each datum the operation takes, by its name. */
  fields: Record<string, DatumWords>;
  /** The numbers of its answer that say another thing, by their path through its objects and lists (`rows.price`): an amount in the minor unit of its currency, or a day of the week (from Monday, 0 or 1). */
  answer: Record<string, 'money' | 'weekday' | 'iso_weekday'>;
  /** The name the screens give each code of a closed list of its answer, in the person's language, by the path of its datum through its objects and lists (`rows.status`) and at an object whose keys are open (`scopes{}`). */
  names: Record<string, Record<string, string>>;
  /** The business's currency, which its amounts are said in unless a datum names another. */
  money: BusinessMoney;
}

export interface PersonDetailOut {
  /** The person in this hub: their account's local name (``saas:<id>``). */
  id: string;
  /** Their name. */
  name: string;
  /** Their initials. */
  initials: string;
  /** Their erplora.com address; null for whoever does not see the team's contact details. */
  email: string | null;
  /** The role of their invitation, erplora.com's. */
  role: 'hub_owner' | 'hub_admin' | 'hub_manager' | 'hub_employee' | 'hub_accountant';
  /** The role that rules what they may do here, in the reader's words: the business's own by its name, else the one of their invitation. */
  role_name: string;
  /** How they get in. */
  ways: PersonWaysOut;
  /** How they get in, in the reader's words («Account + PIN»). */
  access: string;
  /** False: erplora.com names them, and they have not entered this hub yet. */
  entered: boolean;
  /** It is the person who asks. */
  me: boolean;
  /** When their PIN was chosen, ISO 8601; null without one. */
  pin_set_at: string | null;
  /** When their badge was given, ISO 8601; null without one. */
  badge_set_at: string | null;
  /** The id of the role of the business that rules what they may do (base.role.list); null: their invitation's. */
  business_role: string | null;
  /** Why who asks may not give them a role; null when they may, or when who asks does not manage roles. */
  role_refusal: 'base.role_of_owner' | 'base.role_of_accountant' | 'base.role_own' | 'base.role_above' | null;
  /** What who asks may change of their way in and of their role. */
  may: PersonMayOut;
}

export interface PersonIn {
  /** The ``id`` of a person of ``base.person.list``. */
  person: string;
}

/** The people of the business of the request. */
export interface PersonListIn {
  /** Only those holding this text, as Employees searches. */
  search?: string | null;
}

export interface PersonListOut {
  /** Every person once, the owner first. */
  people: PersonOut[];
  /** The plan's places against the ones taken. */
  seats: SeatsOut;
}

/** What who asks may change of this person's way in and of their role in this business. */
export interface PersonMayOut {
  /** Who asks may remove their PIN. */
  remove_pin: boolean;
  /** Who asks may give them a badge, or remove it. */
  set_badge: boolean;
  /** Who asks may give them a role of the business, or return them to their invitation's. */
  give_role: boolean;
}

export interface PersonOut {
  /** The person in this hub: their account's local name (``saas:<id>``). */
  id: string;
  /** Their name. */
  name: string;
  /** Their initials. */
  initials: string;
  /** Their erplora.com address; null for whoever does not see the team's contact details. */
  email: string | null;
  /** The role of their invitation, erplora.com's. */
  role: 'hub_owner' | 'hub_admin' | 'hub_manager' | 'hub_employee' | 'hub_accountant';
  /** The role that rules what they may do here, in the reader's words: the business's own by its name, else the one of their invitation. */
  role_name: string;
  /** How they get in. */
  ways: PersonWaysOut;
  /** How they get in, in the reader's words («Account + PIN»). */
  access: string;
  /** False: erplora.com names them, and they have not entered this hub yet. */
  entered: boolean;
  /** It is the person who asks. */
  me: boolean;
}

/** How a person gets in: the account always; at the shared tills, a PIN and a badge when the hub keeps them. */
export interface PersonWaysOut {
  /** They enter with their erplora.com account: always. */
  account: boolean;
  /** They have a PIN for the shared tills. */
  pin: boolean;
  /** They have a badge for the shared tills. */
  badge: boolean;
}

export interface PinPersonOut {
  /** The person's way in on this hub (what a PIN entry names), never their account. */
  id: string;
  /** The person's name as the grid shows it. */
  name: string;
  /** The initials on the person's tile. */
  initials: string;
  /** How many digits this person's PIN has: their pad enters at the last one. */
  pin_length: number;
}

export interface PinSetIn {
  /** The new PIN: digits only, as many as the business asks for. */
  pin: string;
  /** The PIN it replaces, when the person has one. */
  current?: string;
}

export interface PinSetOut {
  /** The PIN was saved. */
  set: boolean;
}

/** ``base.plan.usage``: the plan's limits (the SaaS's photo, ``plan``) against what the business uses. A figure not measured yet comes as None, never as a zero. */
export interface PlanUsageOut {
  /** The Hub has the business's plan from erplora.com; a demo, or a business just made, has not. */
  known: boolean;
  /** A demo: nothing of it is measured, and its data is deleted when it ends. */
  demo: boolean;
  /** ERPlora's own business: it has no plan and never will, so nothing to upgrade. */
  platform: boolean;
  /** The plan the business is on (free, starter…); None: not known. */
  plan_slug: string | null;
  /** The places of the plan its people take, as Employees counts them. */
  people: LimitOut;
  /** The devices with a session open on this hub. */
  devices: LimitOut;
  /** The apps the business chose. */
  apps: LimitOut;
  /** The size of its database. */
  database: DatabaseUsageOut;
  /** The space its files take. */
  files: FilesUsageOut;
  /** What it does at once in its database. */
  connections: ConnectionsUsageOut;
  /** The requests served this month. */
  requests: RequestsUsageOut;
  /** The people with activity. */
  activity: ActivityUsageOut;
}

/** Only the fields sent change (an empty one: the business's); at least one. */
export interface PreferencesIn {
  /** es or en; empty: the business's. Not sent: unchanged. */
  language?: '' | 'es' | 'en' | null;
  /** system, light or dark; empty: the business's. Not sent: unchanged. */
  theme_mode?: '' | 'system' | 'light' | 'dark' | null;
  /** The colours; empty: the business's. Not sent: unchanged. */
  palette?: '' | 'erplora' | 'terracotta' | 'corporate' | 'minimal' | 'forest' | 'ocean' | 'violet' | null;
}

export interface PreferencesOut {
  /** The language now in use: the person's, else the business's. */
  language: '' | 'es' | 'en';
  /** The person's theme; empty: the business's. */
  theme_mode: '' | 'system' | 'light' | 'dark';
  /** The person's colours; empty: the business's. */
  palette: '' | 'erplora' | 'terracotta' | 'corporate' | 'minimal' | 'forest' | 'ocean' | 'violet';
}

export interface ProfileOut {
  /** The person's first name, as this business shows it. */
  first_name: string;
  /** Their last name. */
  last_name: string;
  /** An email to reach them; it gives and takes no access. */
  contact_email: string;
  /** Where this hub serves the photo; empty without one. */
  avatar_url: string;
  /** es or en; empty: the business's. */
  language: '' | 'es' | 'en';
  /** system, light or dark; empty: the business's. */
  theme_mode: '' | 'system' | 'light' | 'dark';
  /** The colours; empty: the business's. */
  palette: '' | 'erplora' | 'terracotta' | 'corporate' | 'minimal' | 'forest' | 'ocean' | 'violet';
  /** The role that rules what the person may do here, by its name: the business's own as it named it, else their invitation's in the reader's language; empty without one. */
  role: string;
  /** The person has a PIN for the shared tills. */
  has_pin: boolean;
  /** How many digits the person's PIN has; null without one. */
  current_pin_length: number | null;
  /** How many digits a new PIN needs: the business's. */
  pin_length: number;
}

export interface ProfileUpdateIn {
  /** The first name this business shows. */
  first_name: string;
  /** The last name. */
  last_name?: string;
  /** An email to reach the person; it gives and takes no access. */
  contact_email?: string;
}

export interface QrCardsFileOut {
  /** The file's name, in the language of whoever asks for it. */
  filename: string;
  /** The file's type, a PDF. */
  content_type: string;
  /** The PDF, in base64. */
  content_base64: string;
}

export interface QrCardsIn {
  /** The read that gives the cards, by its name. */
  source?: string;
  /** Its params, as a JSON object. */
  params?: string;
}

export interface QrCardsPageOut {
  /** The A4 page of the cards, whole: the page the PDF is printed from. */
  html: string;
}

export interface QrCardsPrintOut {
  /** The print jobs Printing queued, one per card. */
  jobs: string[];
  /** The receipt printer that prints them, as the business named it. */
  printer: string | null;
  /** No device prints that printer now: the cards wait in its queue until one set up in Printing › Devices does. */
  waits_for_device: boolean;
}

/** The read that names the record a datum takes. */
export interface RecordRead {
  /** The read, by its operation's name. */
  read: string;
  /** The datum of the read that takes the value. */
  param: string;
  /** The data of its answer that name the record: the first one that is not empty. */
  name: string[];
  /** The data beside this one the read takes too. */
  within: string[];
  /** The data beside this one that, when they come, name the record instead. */
  unless: string[];
}

/** A page of the release notes, newest first. */
export interface ReleaseNoteListIn {
  /** How many notes to return (1 to 100). */
  limit?: number;
  /** How many notes to skip, to read the next pages. */
  offset?: number;
}

export interface ReleaseNoteListOut {
  /** The page asked, newest first. */
  items: ReleaseNoteOut[];
  /** How many notes there are, beyond this page. */
  total: number;
}

/** One change the business notices, in the person's language. */
export interface ReleaseNoteOut {
  /** Stable while the note exists. */
  id: string;
  /** The day the change reached the businesses, YYYY-MM-DD. */
  date: string;
  /** new: something new; improved: an improvement; fixed: a fix. */
  kind: 'new' | 'improved' | 'fixed';
  /** The change, in a few words. */
  title: string;
  /** What the person can do now, in a sentence or two of plain text. */
  body: string;
}

export interface RemovalOut {
  /** The app's id. */
  id: string;
  /** The app's name, in the person's language. */
  label: string;
  /** Rows of the load removed. */
  removed: number;
  /** Rows whose app refused to remove them; the reasons in problems. */
  failed: number;
  /** What went wrong, the first ones, in the person's language. */
  problems: string[];
}

/** The requests the business has served this calendar month (UTC). */
export interface RequestsUsageOut {
  /** How many; None: never counted yet. */
  this_month: number | null;
  /** Since which day of the business they are counted, when that is after day 1; otherwise None. */
  since: string | null;
}

export interface ResetDatasetOut {
  /** «<app>.<what>»: a dataset, e.g. «inventory.product». */
  key: string;
  /** The dataset's name, in the person's language. */
  label: string;
  /** How many rows it has. */
  rows: number;
}

export interface ResetSectionNameOut {
  /** The section's app, by id. */
  id: string;
  /** Its name, in the person's language. */
  label: string;
}

export interface ResetSectionOut {
  /** The section's app, by id. */
  id: string;
  /** Its name, in the person's language. */
  label: string;
  /** Rows it would lose. */
  rows: number;
  /** What it would lose, by dataset. */
  datasets: ResetDatasetOut[];
}

/** How the last reset of the business went (``Hub.reset_sections``): asked, copying, emptying, done or failed. */
export interface ResetStateOut {
  /** copying the data first; emptying the sections; done; failed. */
  state: 'copying' | 'emptying' | 'done' | 'failed';
  /** The sections asked, by name. */
  sections: ResetSectionNameOut[];
  /** Who asked for it, by name. */
  requested_by: string;
  /** Why it failed: dumps_unavailable, dump_failed, emptying_failed or hub_not_ready; empty otherwise. */
  error: string;
  /** What was removed of each section (done). */
  removed: RemovalOut[];
  /** When it ended, ISO 8601; null while it runs. */
  finished_at: string | null;
}

export interface RoleAppOut {
  /** The app's label; «base» for the business itself and «sensitive» for the sensitive data. */
  app: string;
  /** Its name, in the reader's language. */
  name: string;
  /** Its permissions, with what the role does with each. */
  permissions: RolePermissionOut[];
}

export interface RoleAssignIn {
  /** The ``id`` of a person of ``base.person.list``. */
  person: string;
  /** The id of a role of the business (base.role.list) to give it to the person; the role of their invitation (``role`` in base.person.list) to return them to it. Any other basic role is given on erplora.com. */
  role: string;
}

export interface RoleAssignOut {
  /** The ``id`` of the person in base.person.list. */
  person: string;
  /** The person's name. */
  name: string;
  /** The key of the role they have now, as base.role.list names it: a basic one, or the business's own. */
  role: 'hub_owner' | 'hub_admin' | 'hub_manager' | 'hub_employee' | 'hub_accountant' | string;
  /** Its name. */
  label: string;
}

export interface RoleCreateIn {
  /** The new role's name. */
  name: string;
  /** A role's key, from base.role.list: hub_owner, hub_admin, hub_manager… for a basic one, an id for the business's own. */
  based_on: string;
  /** What it is for. */
  description?: string;
}

export interface RoleDeleteOut {
  /** The id of the role deleted. */
  key: string;
}

export interface RoleDetailIn {
  /** A role's key, from base.role.list: hub_owner, hub_admin, hub_manager… for a basic one, an id for the business's own. */
  role: string;
  /** How many items of the answer's list to leave out, to read on where a cut answer stopped. */
  offset?: number;
}

export interface RoleDetailOut {
  /** A basic role as erplora.com names it (hub_owner…); the business's own, its id. */
  key: string;
  /** Its name, in the reader's language for a basic one. */
  label: string;
  /** What it is for. */
  description: string;
  /** Where the role comes from: erplora.com or this business. */
  origin: 'basic' | 'own';
  /** How many people of the business have it. */
  members: number;
  /** The business's own: an app turned on or a permission added after it was saved is still to look at. */
  to_review: boolean;
  /** The role that rules what who asks may do: they see it and never change it. */
  mine: boolean;
  /** The business first, each app that is on by its name, the sensitive data last. */
  apps: RoleAppOut[];
}

export interface RoleIn {
  /** A role's key, from base.role.list: hub_owner, hub_admin, hub_manager… for a basic one, an id for the business's own. */
  role: string;
}

/** The roles of the business of the request. */
export interface RoleListIn {
  /** Only those holding this text, as Roles searches. */
  search?: string | null;
}

export interface RoleListOut {
  /** erplora.com's roles from the top, then the business's own by name. */
  roles: RoleRowOut[];
}

export interface RolePermissionOut {
  /** The permission, by its name. */
  permission: string;
  /** What the permission lets a person do, in business words and the reader's language. */
  phrase: string;
  /** on: the role does it; approval: only if a manager approves it there and then with their PIN; off: not at all. */
  state: 'on' | 'approval' | 'off';
  /** A manager can approve it there and then, so a role may leave it to approval. */
  approvable: boolean;
  /** The business's own: the role was saved before this permission was there to look at. */
  to_review: boolean;
}

export interface RoleRowOut {
  /** A basic role as erplora.com names it (hub_owner…); the business's own, its id. */
  key: string;
  /** Its name, in the reader's language for a basic one. */
  label: string;
  /** What it is for. */
  description: string;
  /** Where the role comes from: erplora.com or this business. */
  origin: 'basic' | 'own';
  /** How many people of the business have it. */
  members: number;
  /** The business's own: an app turned on or a permission added after it was saved is still to look at. */
  to_review: boolean;
  /** The role that rules what who asks may do: they see it and never change it. */
  mine: boolean;
  /** How many permissions of the apps of this deployment it gives. */
  permissions: number;
}

export interface RoleUpdateIn {
  /** A role's key, from base.role.list: hub_owner, hub_admin, hub_manager… for a basic one, an id for the business's own. */
  role: string;
  /** A new name. Not sent: unchanged. */
  name?: string | null;
  /** A new description. Not sent: unchanged. */
  description?: string | null;
  /** The permissions that change, by their name in base.role.detail, each with what it becomes. on: the role does it; approval: only if a manager approves it there and then with their PIN; off: not at all. */
  states?: Record<string, 'on' | 'approval' | 'off'> | null;
}

export interface SaasPassIn {
  /** Where the pass leads on erplora.com: plan, this business's plan; business, its panel. */
  next: 'plan' | 'business';
}

export interface SaasPassOut {
  /** erplora.com's door with the signed pass: it opens for a minute, once. */
  url: string;
}

/** The places of the plan the SaaS's last photo carries (``plan.max_users``; 0 is none). */
export interface SeatsOut {
  /** False: no photo with the plan's places yet. */
  known: boolean;
  /** Places taken by the business's people. */
  used: number;
  /** Places the plan includes; null: no limit. */
  limit: number | null;
  /** Every place is taken. */
  full: boolean;
}

/** A fingerprint of what the session may do: it changes exactly when its permissions, the name of its role or what a manager may approve for it do. */
export interface SessionAccessOut {
  key: string;
}

export interface SessionIdleOut {
  /** Whether this device offers «Switch user»: a shared device of a business that asks for the PIN, with somebody of it who has one. */
  switch_user: boolean;
  /** After how many minutes without use this device's session closes; null: it does not (a personal device, or a business that does not always ask). */
  idle_minutes: number | null;
}

export interface SetupItemOut {
  /** «<app>.<step>»: «base.apps», «base.mandatory.<app>» (turn on an app mandatory in the business's country), «base.team» or a module's own step. */
  key: string;
  /** The app that declares the step («base» for the platform's). */
  app: string;
  /** «unavailable»: ours, not the person's task (nothing could be turned on). */
  state: 'done' | 'pending' | 'unavailable';
  /** «legal» (needed to invoice) is base's list; else the module's «required». */
  level: 'legal' | 'functional' | 'recommended';
  /** The module marks it as needed to work. */
  required: boolean;
  /** False: a pending ⛔ that the person cannot set up (an administrator must). */
  actionable: boolean;
  /** The step's title, in the person's language. */
  title: string;
  /** What the step sets up, in the person's language. */
  description: string;
  /** Its icon, an Iconify name. */
  icon: string;
  /** The screen that completes it. */
  route: string;
  /** Its place in the list, lowest first. */
  order: number;
}

export interface SetupStatusOut {
  /** The list's title as the Home shows it, in the person's language. */
  title: string;
  /** Steps in the list. */
  total: number;
  /** Steps still to do. */
  pending: number;
  /** Steps that are not the person's task. */
  unavailable: number;
  /** Pending ⛔ steps: the invoice is refused until they are done. */
  blocking_pending: number;
  /** The steps, in order. */
  items: SetupItemOut[];
}

export interface SupportAccessOut {
  /** Whether ERPlora's support may enter the business; off by default. */
  enabled: boolean;
  /** Whether who asks may change it (who runs the business). */
  can_change: boolean;
  /** Who changed it last; empty if nobody has. */
  updated_by: string;
  /** When it was changed last, ISO 8601; null if never. */
  updated_at: string | null;
  /** The last times support entered, the most recent first. */
  visits: SupportVisitOut[];
}

export interface SupportAccessUpdateIn {
  /** true lets ERPlora's support enter the business; false takes them out at once. */
  enabled: boolean;
}

export interface SupportAttachmentFileOut {
  /** Its name. */
  name: string;
  /** Its type. */
  content_type: string;
  /** The file, in base64. */
  content_base64: string;
}

export interface SupportAttachmentIn {
  /** The file's id, as its message gives it. */
  id: string;
}

export interface SupportAttachmentOut {
  /** The file's id, to download it. */
  id: string;
  /** Its name. */
  name: string;
  /** Its type. */
  content_type: string;
  /** Its bytes. */
  size: number;
}

export interface SupportMessageOut {
  /** The message's id. */
  id: string;
  /** «agent» is ERPlora's support. */
  author: 'customer' | 'agent';
  /** Who wrote it, by name. */
  author_name: string;
  /** What it says. */
  text: string;
  /** When it was written, ISO 8601 with its UTC offset. */
  created_at: string;
  /** Its files. */
  attachments: SupportAttachmentOut[];
}

export interface SupportMessagesIn {
  /** The messages before this one, to read further back. */
  before?: string | null;
}

export interface SupportMessagesOut {
  /** The latest, from the oldest to the newest. */
  messages: SupportMessageOut[];
  /** Whether there are older ones. */
  has_more: boolean;
}

/** What the person writes to erplora.com's support from «Report a problem», with the limits of erplora.com's own form for it; the account, the business and the browser go with it on their own. */
export interface SupportReportIn {
  /** The problem, in a few words. */
  subject: string;
  /** What happened, in the person's words. */
  description: string;
  /** The screen the person was on. */
  page?: string | null;
}

export interface SupportReportOut {
  /** Where support answers: the account's email. */
  reply_to: string;
}

/** A message to ERPlora's support: words, files or both. The account, the business and the browser go with it. */
export interface SupportSendIn {
  /** What the person writes to support. */
  text?: string;
  /** The screen the person was on. */
  page?: string | null;
}

export interface SupportUnreadOut {
  /** Answers of support the person has not read. */
  count: number;
  /** The last answer told, read or not: another one, another id. */
  last_message_id: string | null;
  /** When that answer came, ISO 8601; null without one. */
  last_message_at: string | null;
}

export interface SupportVisitOut {
  /** Who of ERPlora's support entered: their name, else their email. */
  person: string;
  /** When they entered, ISO 8601 with its UTC offset. */
  entered_at: string;
}

export interface SystemCardOut {
  /** «<app>.<card>». */
  key: string;
  /** The app of the card, by id. */
  app: string;
  /** The Vue component of the app's frontend/components/ that paints it, without .vue. */
  component: string;
}

export interface SystemCardsOut {
  /** The cards this person may see, of the apps on. */
  cards: SystemCardOut[];
}

/** ``base.system.status``: what runs. No usage figures: one service runs every business, so CPU, memory and connections have no figure per business. */
export interface SystemStatusOut {
  /** The release running: its commit, short; dev in local development. */
  version: string;
  /** When that release was published, ISO 8601; null when it is not known, never made up. */
  released_at: string | null;
}

export interface TemplateOut {
  /** «<vertical>.<language>». */
  key: string;
  /** The template's name, in its language. */
  name: string;
  /** What it brings, in its language. */
  description: string;
  /** The language of its texts. */
  language: '' | 'es' | 'en';
  /** ISO 3166 code: the country its taxes and prices are for. */
  country: string;
  /** The kind of business it is for: restaurant, hair_salon, distribution or invoicing. */
  vertical: string;
  /** The template's version. */
  version: string;
  /** The apps it turns on: its vertical's. */
  apps: BlueprintAppOut[];
  /** What it brings, by dataset. */
  contents: BlueprintPartOut[];
}

export interface WidgetListOut {
  /** The panels this person may put on the board. */
  widgets: WidgetOut[];
}

export interface WidgetOut {
  /** «<app>.<panel>»; «<app>.<panel>.<row>» for a panel its app shows once per row. */
  key: string;
  /** The app of the panel, by id. */
  app: string;
  /** The panel's title, in the person's language. */
  title: string;
  /** Its icon, an Iconify name. */
  icon: string;
  /** The group of the picker: the panel's own, or its app's name. */
  category: string;
  /** Its width on the board: small, medium or large. */
  size: 'sm' | 'md' | 'lg';
  /** On by default, before the person chooses. */
  default: boolean;
  /** How it renders without a component of its own (kpi, stat, sparkline…). */
  kind: 'kpi' | 'stat' | 'sparkline' | 'bar-list' | 'timeline' | 'chart' | null;
  /** The query that feeds it, followed live by the SPA. */
  operation: string | null;
  /** Its operation's input; a panel of its own component gets them as its props. */
  params: Record<string, unknown>;
  /** Prop of the panel → field of the operation's result. */
  map: Record<string, string>;
  /** Literal props of the panel. */
  options: Record<string, unknown>;
  /** A Vue component of the app's frontend/components/, without «.vue». */
  component: string | null;
  /** Its component sits in the board's frame, its icon and title above it; else it paints its whole card. */
  framed: boolean;
  /** The events after which it reads again. */
  refresh_on: string[];
  /** Its operation is a live query: the SPA follows it, else it asks once. */
  live: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** The people who can enter by PIN on the shared device that asks, by name and initials, with each PIN's length; empty where no PIN pad is offered. What the PIN screen of a till shows before anyone is in, so it needs no session. Someone the PIN would not let in, and an address that tried too many wrong PINs (with the seconds it still waits), get the same answer with nobody in it. Each PIN's length is the one it was chosen with, even after the business changes the length for new PINs. */
    'base.access.door': { input: Record<string, never>; output: AccessDoorOut };
    /** The door's grid for a session: «Switch user», live, so a new PIN shows up and a person removed leaves without reloading the till. */
    'base.access.faces': { input: Record<string, never>; output: AccessDoorOut };
    /** The people of the business who can give the person who asks more access, by name only, from the top role down. What the screen a person may not open shows. A role is changed on erplora.com by someone at least two roles above the person, who gives a role between the two: an employee asks the owner or an administrator, and a manager only the owner. People invited who have not entered yet count too; never an email, and an account without a name shows the part of its email before the at sign. */
    'base.access.grantors': { input: Record<string, never>; output: GrantorsOut };
    /** How the business asks who is at the till: when the PIN pad asks, after how many minutes without use it asks again and how many digits a PIN has. Readable by anyone of the business; only who runs it may change them, with base.access.settings_update. */
    'base.access.settings': { input: Record<string, never>; output: AccessSettingsOut };
    /** Changes how the business asks who is at the till: when the PIN pad asks, after how many idle minutes it asks again, and the length of new PINs. Only the fields sent change. PINs of the other length keep working until their owners change them, and the sessions already open keep the end they had. */
    'base.access.settings_update': { input: AccessSettingsUpdateIn; output: AccessSettingsOut };
    /** The OpenAPI document of what the apps this business has publish for other systems, with those apps by name. Refused while the business hides its API's documentation (base.api_doc.settings says whether it shows it). */
    'base.api_doc.get': { input: Record<string, never>; output: ApiDocOut };
    /** Whether the business shows its API's documentation, and whether the person who asks may change that. Off until someone who runs the business turns it on with base.api_doc.settings_update. */
    'base.api_doc.settings': { input: Record<string, never>; output: ApiDocSettingsOut };
    /** Shows or hides the documentation of this business's API for whoever connects another system; saved at once. */
    'base.api_doc.settings_update': { input: ApiDocSettingsUpdateIn; output: ApiDocSettingsOut };
    /** Makes an API key for another system, with a name, its requests a minute and what it may do on each app or on every app. The answer carries its whole token, the only time it is shown. A key never gets more than the person who makes it may do. The Hub keeps only the token's digest and its first characters. */
    'base.api_key.create': { input: ApiKeyCreateIn; output: ApiKeyTokenOut };
    /** One API key of the business by its id, as the list of keys shows it. Its name, the start of its token, what it may do, its requests a minute and whether it was revoked. */
    'base.api_key.detail': { input: ApiKeyIdIn; output: ApiKeyOut };
    /** Lists the business's API keys for other systems, newest first, with what each may do. Also the apps a key can reach and the most the person who asks may give a key. Never a whole token: only its first characters. Revoked keys stay listed. For one key by its id, base.api_key.detail. */
    'base.api_key.list': { input: Record<string, never>; output: ApiKeyListOut };
    /** Revokes an API key at once and for good: any system using it loses access. The key stays listed as revoked, for the record. */
    'base.api_key.revoke': { input: ApiKeyIdIn; output: ApiKeyRevokeOut };
    /** Gives an API key a new token, shown once in the answer; the old token stops working at once. A revoked key cannot be rotated. To stop a key for good, base.api_key.revoke. */
    'base.api_key.rotate': { input: ApiKeyIdIn; output: ApiKeyTokenOut };
    /** Turns off one of the business's apps, by its name or its id, with the apps that came along only with it. It leaves everyone's menu and its screens stop opening, and nothing is deleted. An app the business's country requires (mandatory in base.app.get) stays on. Refused with 409 while an app on needs it, naming the ones to turn off first («base.app_required»), and when the app, one that would go off with it or one that needs it says why not («base.app_vetoed»), and with the ones it fits when a name fits several. already is true when it was off already. */
    'base.app.disable': { input: AppChangeIn; output: AppChangeOut };
    /** Turns on one of the business's apps, by its name or its id, with the apps it needs, which come along: it shows in the menu with the data it had. Only the app named counts against the plan's limit of apps, never what comes along. Refused with 402 when a paid app has no right to it («app_entitlement_blocked») or the plan's limit is reached («base.app_limit_reached»; never for one the country requires), and with 409 when the app or one that comes along says why not («base.app_vetoed»). A name that fits several apps is refused naming them. While its tables are being made it answers creating with 202 and is on in a moment; already is true when nothing changed. One base.app.get says is mandatory cannot be turned off once on. */
    'base.app.enable': { input: AppChangeIn; output: AppChangeOut };
    /** Which of the business's apps a name names, as a person says it, or an id. Its id, its name, what it is for, its state and whether the business's country requires it (mandatory: once on, it cannot be turned off). A name that fits several apps is refused naming them. */
    'base.app.get': { input: AppRefIn; output: AppRefOut };
    /** Every app of the business, on or not, as the apps page shows it. Each with its state, where its right comes from, what it needs and what needs it, and why flipping its switch would be refused. Also the plan's limit of chosen apps against the chosen ones on, and the addresses of erplora.com's store and plans for this business. For one app by the name a person says, base.app.get. */
    'base.app.list': { input: Record<string, never>; output: AppListOut };
    /** Tries again to set up an app whose tables could not be made (state failed), with what it needs that failed too: it is creating again and on in a moment. Refused with 409 for an app that is not failed («base.app_not_failed») and when the app says why it cannot go on («base.app_vetoed»). The app by its name or its id, as base.app.enable takes it. */
    'base.app.retry': { input: AppChangeIn; output: AppChangeOut };
    /** A manager approves a refused action with their PIN or badge, and gets a pass of one use for two minutes, bound to who asked, that action and that very request. The refused request answered requires_elevation with its fingerprint; the pass goes back as the X-Elevation-Token header of the same request. Refused for an action that is not approved with a PIN. */
    'base.approval.approve': { input: ApprovalIn; output: ApprovalPassOut };
    /** Who of the business can approve a refused action with their PIN: the people who hold its permission and have a PIN. Each by name and initials, with their PIN's length. Nobody for an action no app offers to approve. */
    'base.approval.approvers': { input: ApproversIn; output: ApproversOut };
    /** The record of approvals as a CSV file in the person's language: every action the search and filters keep, not only one page, newest first. Same search and filters as base.approval.list. It names people of the business. */
    'base.approval.export': { input: ApprovalExportIn; output: ApprovalExportOut };
    /** A page of the record of approvals, newest first by default. It holds the actions approved with a manager's PIN or badge and those done by someone who needed no approval, in words, with who, how and whether they were done. Read only. It searches and filters as base.approval.export does, which gives every action they keep as a CSV file. */
    'base.approval.list': { input: ApprovalListIn; output: ApprovalListOut };
    /** One round of the browser's assistant, passed on to the model as the browser made it: the Hub runs nothing and nothing waits. The last round allowed offers no tool and says so before the instructions; a model that still asks for one after hearing so twice goes no further. The instructions end with what is never done from the chat, with the link to the screen where the person does it, and then the language of the answer. */
    'base.assistant.browser_turn': { input: BrowserTurnIn; output: BrowserTurnOut };
    /** Sends erplora.com's team an assistant's answer the person reports, with the question that led to it and their comment. The reason is incorrect, harmful, not following instructions or other. */
    'base.assistant.report': { input: AssistantReportIn; output: AssistantReportOut };
    /** One turn of the server's assistant: it runs the reads the model asked for and shows the card of a write that needs a yes. Then it makes the next round ready for the model. A write runs only with the person's yes, and only on what its card showed; a tool the person was not offered never runs. The round goes out with the tools of what was asked, then the ones the open page offers, and the instructions with the person's role and the writes a manager must approve. The last round allowed offers no tool, so the model answers with what was done and what is left; a model that still asks for one stops the turn. */
    'base.assistant.turn': { input: AssistantTurnIn; output: AssistantTurnOut };
    /** This month's assistant messages of the business as erplora.com counts them: how many were used, of how many, and when they come back. What cannot be read is an error, never a number made up. */
    'base.assistant.usage': { input: Record<string, never>; output: AssistantUsageOut };
    /** The Home's bell: the counters above zero this person may see, gravest first, each with what it means and the screen that deals with it. The apps' own counters, support's answers to the person, for who manages roles those to review, and for who runs the business the events that could not be delivered, the reasons to upgrade its plan and an unpaid invoice of the plan. */
    'base.bell.counters': { input: Record<string, never>; output: BellCountersOut };
    /** Makes a file of the business's data, to keep as a backup or share as a template, in base64 to save as a .blueprint.zip. It holds the apps chosen, the ones whose data travels and which datasets. A backup takes the customers too; a template never carries personal data. Products and services go with their own photos. The business's history, people, PINs and fiscal data travel in neither. What can travel, app by app, comes from base.dataset.list. Another business loads the file with base.blueprint.import. */
    'base.blueprint.export': { input: BlueprintExportIn; output: BlueprintFileOut };
    /** Loads a template of the catalogue, an uploaded .blueprint.zip, or what an earlier load left out. It keeps its report and the rows it created, so it can be undone. It first turns on the apps the blueprint lists that are off; one refused (the plan's limit, no right to it) stays off, loads nothing and its report says why. An app still being set up is waited for: a template's part of it loads once the app is on, while a file is not kept, so its report says to upload it again. What the business already has stays as it was. The file of a business is made in it, on Settings › Data and backups › Export: as a template, never the customers, or as a backup, the customers too. It takes the data of the apps chosen, the products and services with their own photos, and never the business's history, people, PINs or fiscal data. */
    'base.blueprint.import': { input: BlueprintImportIn; output: ImportOut };
    /** What a template of the catalogue or an uploaded file brings and what of it would load in this business, app by app; it writes nothing. A command only because a file does not fit in a query string. Load it with base.blueprint.import. */
    'base.blueprint.inspect': { input: BlueprintSourceIn; output: BlueprintSummaryOut };
    /** The catalogue of templates to start a business with example data, one per kind of business, in its language. Each with the apps it turns on and what it brings. The business's country first, then its language, then its kind of business. Also whether the business has nothing a template brings yet. */
    'base.blueprint.list': { input: Record<string, never>; output: BlueprintListOut };
    /** The business as erplora.com registered it: its name, country, time zone, language and currency. Each is named in the person's language, with its logo and where its settings are changed. Its name, time zone and language are changed on erplora.com, never here. Its country no longer changes once the business is ready, and its currency is always the country's. A demo has no business there, so it has no name and takes the deployment's zone and language. Without settings_url and not a demo, it is ERPlora's own business, which only ERPlora sets. */
    'base.business.get': { input: Record<string, never>; output: BusinessOut };
    /** Removes the business's logo; nothing changes when it had none. */
    'base.business.logo_remove': { input: Record<string, never>; output: BusinessLogoOut };
    /** Sets the business's logo from an uploaded JPG, PNG or WebP image, kept with a black and white version for the receipt printer; it replaces the one it had. */
    'base.business.logo_set': { input: ImageUploadIn; output: BusinessLogoOut };
    /** Which image of the shared library a reference (catalog:<folder>/<name>) names: its title in the person's language and where it is served. */
    'base.catalog_image.get': { input: CatalogImageRefIn; output: CatalogImageOut };
    /** Finds images in ERPlora's shared library for a product, a service or a set menu by what it is called, in Spanish or English. The best match first, a page at a time. Each image goes by its title, in the person's language (English when it is not Spanish); its reference only serves to set it as the image of a product, a service or a set menu. Anyone who may see the Home may search; setting an image needs the app's own permission. */
    'base.catalog_image.search': { input: CatalogImageSearchIn; output: CatalogImagePage };
    /** Every app on in the business, with its datasets and how many rows each has: what an export can take, and whether the app keeps data that never travels. */
    'base.dataset.list': { input: Record<string, never>; output: DatasetListOut };
    /** The mode of the browser that asks, shared or personal, who chose it and whether the hub knows this device (someone entered with an account from it). An unknown device reads as shared, the strict mode. Its mode is changed with base.device.mode_set. */
    'base.device.current': { input: Record<string, never>; output: DeviceCurrentOut };
    /** One device of the business by its id, as the list of devices shows it. */
    'base.device.detail': { input: DeviceByIdIn; output: DeviceOut };
    /** The business's devices, the last used first. Each with its name, browser, mode, whether it has a session open, who entered last and whether nobody used it in 30 days. Never a device's token, which is its proof. Also how many unused ones base.device.prune would remove. */
    'base.device.list': { input: Record<string, never>; output: DeviceListOut };
    /** Sets the mode of the browser that asks, shared or personal, never another device's. The sessions opened from now on follow it; the open one keeps the end it had. Only for the device in use: when the PIN pad asks across the business is base.access.settings_update's. */
    'base.device.mode_set': { input: DeviceModeIn; output: DeviceCurrentOut };
    /** Removes every device nobody entered on in 30 days, never the one in hand, as base.device.remove removes one. */
    'base.device.prune': { input: Record<string, never>; output: DevicePruneOut };
    /** Removes one of the business's devices: its session ends, not its people's access; whoever has an account can enter on it again, and then it is a new device. Until then no PIN opens it. Signing out is done from the user card at the top of the side menu, and removes nothing. */
    'base.device.remove': { input: DeviceByIdIn; output: DeviceRemoveOut };
    /** Names one of the business's devices, the one thing of a device the business decides; 60 characters at most. */
    'base.device.rename': { input: DeviceRenameIn; output: DeviceByIdIn };
    /** The business's last 50 events between apps, newest first, with how their deliveries went; never their content. Filtered by a text and by level (info, warning or error). The deliveries given up on are listed by base.failed_event.list, where they can be resent or discarded. */
    'base.event.list': { input: EventListIn; output: EventListOut };
    /** One delivery of an event between apps that was given up on, by its id, as the list of failed events shows it. */
    'base.failed_event.detail': { input: FailedEventIn; output: FailedEventOut };
    /** Discards one failed delivery of an event between apps, with who, when and why; it stays, with its last error, for the record. What it carried never arrives: a sale's event discarded for Invoicing leaves that sale without its invoice. */
    'base.failed_event.discard': { input: FailedEventDiscardIn; output: FailedEventOutId };
    /** A page of the deliveries of events between apps that were given up on after every attempt, newest first, with the last error and whether they can be resent. A resent one is pending again and a discarded one is closed: neither is listed. */
    'base.failed_event.list': { input: FailedEventListIn; output: FailedEventListOut };
    /** Resends one failed delivery of an event between apps: it is pending again, due now, with its attempts back at zero. Refused when the app it was for is no longer on in the business, where it would fail again. */
    'base.failed_event.retry': { input: FailedEventIn; output: FailedEventOutId };
    /** Resends every failed delivery of the business whose app is still on, and says how many went back to the queue. */
    'base.failed_event.retry_all': { input: Record<string, never>; output: FailedEventCountOut };
    /** Makes a folder in the business's files, never over a file or folder of the same name. */
    'base.file.create_folder': { input: FileFolderCreateIn; output: FilePathOut };
    /** Deletes a file, or a folder with everything in it, for good: there is no bin. */
    'base.file.delete': { input: FileDeleteIn; output: FileDeletedOut };
    /** The business's files: every folder as a tree, the files of the folder asked for, the space used against the plan's limit and what the person may do with them. With shown_by, an app's folder instead (the receipts of Expenses, say), read only. To find a file by its name in any folder, base.file.recent. */
    'base.file.list': { input: FileListIn; output: FileListOut };
    /** Moves a file or a folder to another folder of the business's files; it takes the permissions to upload and to delete. Nothing there is overwritten, and a folder never goes inside itself. */
    'base.file.move': { input: FileMoveIn; output: FilePathOut };
    /** One file of the business by its path: its name, size, type and how it is shown. Its route streams the file's bytes, inline when asked and its type is safe to show. */
    'base.file.read': { input: FileReadIn; output: FileOut };
    /** The newest files of every folder of the business, or the ones whose name holds the search, without minding capitals or accents; 50 at most. */
    'base.file.recent': { input: FileRecentIn; output: FileRecentOut };
    /** Renames a file or a folder within its folder; a folder takes everything in it along. Refused when the new name is taken there. */
    'base.file.rename': { input: FileRenameIn; output: FilePathOut };
    /** Uploads a file in base64 into a folder of the business's files, within the plan's space. A name already taken gets a number in brackets, and programs and files over 25 MB are refused. */
    'base.file.upload': { input: FileUploadIn; output: FileSavedOut };
    /** How the apps on in the business are working, for who runs it: each app's state (working, no signal, not set up or unknown) and what fixes it. Empty for anybody else. */
    'base.health.list': { input: Record<string, never>; output: HealthListOut };
    /** An app's help, or the help of the Hub's own screens with app base. What it is for, its screens and its tasks step by step with their videos, in the person's language when its translation is current. Without the screens the person may not open, nor the tasks their role does not do. With offset, the tasks from that one on and no screens; with flow, that task alone, with the assistant's tools that do it. */
    'base.help.get': { input: AppHelpIn; output: AppHelpOut };
    /** A download link for one copy of the business's database, signed for 15 minutes from when it is asked; a copy of another business is not found. */
    'base.hub.dump_link': { input: HubDumpLinkIn; output: HubDumpLinkOut };
    /** The copies of the business's database, newest first, and how its last reset went; without their links, which base.hub.dump_link gives one at a time. One is made before each reset and when the business is deleted, and each is kept for 90 days. */
    'base.hub.dumps': { input: Record<string, never>; output: HubDumpsOut };
    /** Empties the data of the apps chosen, with the business's name typed to confirm: the business's database is copied first, and only then the sections are emptied. With dry_run, only the plan of what each app would lose. Unavailable (503) when there is nowhere to keep the copy; refused (409) while another reset runs, and always for ERPlora's own business. How it went is read with base.hub.dumps. */
    'base.hub.reset': { input: HubResetIn; output: HubResetOut };
    /** A person of this business by their id in its database: their name, as a record that names them shows it. For naming the user of a staff record or whoever a conversation is assigned to. Someone without access to this business, here or elsewhere, is not found. */
    'base.hub_user.get': { input: HubUserGetIn; output: HubUserOut };
    /** One load of a template or a file into the business, by its id, as the list of loads shows it. Its report app by app, the rows it created and whether it can be undone or retried. */
    'base.import.detail': { input: ImportIdIn; output: ImportOut };
    /** The loads of templates and files into the business, newest first (the last 50), and the last one apart when it did not go in whole and was not undone. */
    'base.import.list': { input: Record<string, never>; output: ImportListOut };
    /** Undoes a load: removes exactly the rows it created, once, through each app's own delete. Rows already gone count as removed; rows an app refuses to remove are reported with the reason. */
    'base.import.undo': { input: ImportUndoIn; output: ImportUndoOut };
    /** Downloads any list of an app as an Excel, a PDF or a CSV, with the filters, search, order and columns its table has set, read whole as the person may read it. An app may write a format of its own (the Excel of invoices for the accountant, say), which then comes from that export. A read that is not a list is refused as one the person may not download. */
    'base.list.export': { input: ListExportIn; output: ListExportOut };
    /** The business's locations, for anyone of the business: the default first, then by name, the ones no longer in use too. */
    'base.location.list': { input: Record<string, never>; output: LocationListOut };
    /** The notices of the person's device: what the apps on tell, with their texts filled in, and support's answers to the person, newest first. */
    'base.notice.list': { input: Record<string, never>; output: NoticeListOut };
    /** Says whether a write would be refused, without running it, and why. It is refused when its data do not fit what it takes or when its app already knows it cannot be done: a record that is not there, a time that cannot be booked. One that is not refused says too the data of its card, when its app says them in its own words: the sentence to read out to a customer, the apps that go off with another, the change of a charge in cash. */
    'base.operation.check': { input: OperationCheckIn; output: OperationCheckOut };
    /** The contracts of an app's operations: what each is for and the JSON Schema of what it takes and answers, with the app's other operations listed to ask for next. Only the operations with a route; empty asks for all of the app's, within a limit of size. */
    'base.operation.describe': { input: OperationDescribeIn; output: OperationDescribeOut };
    /** Finds the operations that do what someone asks, by the words that say it, and the tasks of the manual they are used in. Use it when it is not known which operation does something; to read those of an app already known, use ``base.operation.describe``. Only the apps that are on and what the caller's role lets them do, alone or with a manager's approval; never what is never done from the chat, which the person does on its screen. */
    'base.operation.find': { input: OperationFindIn; output: OperationFindOut };
    /** The index of the operations with a route of the platform and of the apps on in the business: a line per app, its operations by entity, the writes marked. Whatever the person may do: the API refuses the rest. Read an app's contracts with base.operation.describe. */
    'base.operation.index': { input: Record<string, never>; output: OperationIndexOut };
    /** The name of the record a datum of an operation names (a product by its id, say), read as the person by the read its schema marks; nothing else of the record. */
    'base.operation.name': { input: OperationNameIn; output: OperationNameOut };
    /** What a dangerous write will do with the data given, datum by datum as its card says it before the person's yes; none when its app declares no preview. Read as the person, with the write's permission. One that cannot be read is refused with the read's own error, so nothing is confirmed blind. */
    'base.operation.preview': { input: OperationPreviewIn; output: OperationPreviewOut };
    /** What the role of the person who asks does not let them run: the writes of the apps on they may not do, with who of the business can, in a sentence and by name. */
    'base.operation.reach': { input: Record<string, never>; output: OperationReachOut };
    /** How the screens name each datum an operation takes, in the person's language. Also whether the operation is dangerous, which numbers of its answer are amounts or days of the week, the name of each code of a closed list of its answer, and the business's currency its amounts are said in. For drawing the confirmation card of a write before the person says yes. */
    'base.operation.words': { input: OperationWordsIn; output: OperationWordsOut };
    /** Removes a person's badge: the card stops opening anything at once; their account and PIN stay. */
    'base.person.badge_remove': { input: PersonIn; output: PersonDetailOut };
    /** Gives a person of the business a badge for the shared tills: the card's number, kept only as its digest. Never one's own badge, nor a card somebody else carries. Every try counts against a limit for who gives it. */
    'base.person.badge_set': { input: BadgeSetIn; output: PersonDetailOut };
    /** One person of the business, as their page shows it: their role and how they get in, and since when. Also what the person who asks may change of their way in and of their role. */
    'base.person.detail': { input: PersonIn; output: PersonDetailOut };
    /** The business's people, each once and the owner first, with the plan's places used. Each with their role, how they get in (account, PIN, badge) and whether they have entered yet. Filtered by a text. Their email only for who may see the team's contact details. For one person, base.person.detail. Inviting someone, changing the role of their invitation or removing them is done on erplora.com. */
    'base.person.list': { input: PersonListIn; output: PersonListOut };
    /** Removes a person's PIN at once: they can no longer enter at the shared tills with it; their account and badge stay. */
    'base.person.pin_remove': { input: PersonIn; output: PersonDetailOut };
    /** Chooses or changes the PIN of the person who asks: the business's length, digits only and not easy to guess. Never the PIN of another active person of the business. The current PIN is needed when the person has one. Every try counts against a limit of changes, the accepted ones too. */
    'base.pin.set': { input: PinSetIn; output: PinSetOut };
    /** The business's plan against what it uses: places taken by its people, devices in use and apps chosen. Also the size of its database and files, its connections at once, this month's requests and its active people. For who runs the business. What the last night measures and what is counted during the day come as null until measured, never as a zero. The assistant's messages are read apart, with base.assistant.usage. ERPlora's own business (platform) has no plan. */
    'base.plan.usage': { input: Record<string, never>; output: PlanUsageOut };
    /** Removes the photo of the person who asks from their profile. */
    'base.profile.avatar_remove': { input: Record<string, never>; output: AvatarOut };
    /** Sets the photo of the person who asks from a JPG, PNG or WebP image of 2 MB at most, shown only to the people of this business. */
    'base.profile.avatar_set': { input: AvatarIn; output: AvatarOut };
    /** The profile of the person who asks in this business: their name, contact email, photo, language, theme and colours. Also their role, and whether they have a PIN and how many digits a new one needs. Always the person's own; without a profile yet, their account's name. */
    'base.profile.get': { input: Record<string, never>; output: ProfileOut };
    /** Changes the language, theme or colours of the person who asks, applied at once and on any device of the business; an empty value returns to the business's. Only the fields sent change. A new language reaches another device at their next entry. */
    'base.profile.preferences_set': { input: PreferencesIn; output: PreferencesOut };
    /** Changes how the person who asks appears in this business: first name, last name and contact email. The contact email gives and takes no access. */
    'base.profile.update': { input: ProfileUpdateIn; output: ProfileOut };
    /** The A4 page of printable QR cards an app's source gives, as HTML: the tables' ordering codes, say. Each card with its title, detail, what scanning does and its QR. The source's own read checks its permission; a read that is no source of cards is refused. The same cards as a PDF come from base.qr_card.pdf, and on the receipt printer from base.qr_card.print. */
    'base.qr_card.page': { input: QrCardsIn; output: QrCardsPageOut };
    /** The printable QR cards an app's source gives, as an A4 PDF in base64 to download; the same page base.qr_card.page shows. The source's own read checks its permission. Unavailable (503) when the server cannot make PDFs. */
    'base.qr_card.pdf': { input: QrCardsIn; output: QrCardsFileOut };
    /** Prints the QR cards an app's source gives on the business's receipt printer, one print job per card. It takes the permission to print and the source's own. Refused when Printing is off or there is no receipt printer; when no device prints that printer now, the cards wait in its queue. */
    'base.qr_card.print': { input: QrCardsIn; output: QrCardsPrintOut };
    /** Creates a field of the business's own on every record of a kind. It has a name, a type, the options of a select, a place and whether it is required when the record is saved in full. The types are text, number, date, boolean, select and textarea; base.record_field.entities lists the records that take fields. A kind of record the business cannot add fields to is refused. */
    'base.record_field.create': { input: CustomFieldIn; output: CustomFieldRow };
    /** Deletes a field of the business's own, by its id or name, and the value every record had in it. */
    'base.record_field.delete': { input: CustomFieldRefIn; output: CustomFieldDeletedOut };
    /** One field of the business's own, by its id or name: the records it is on, its type, its options, its place and whether it is required or active. */
    'base.record_field.detail': { input: CustomFieldRefIn; output: CustomFieldRow };
    /** Lists the records that take fields of the business's own, by the name base.record_field.create takes, of the apps that are on. */
    'base.record_field.entities': { input: Record<string, never>; output: CustomFieldEntitiesOut };
    /** Lists the fields the business added to its records, with their type, options and whether they are required. Filtered by record, name, type, required or active, in pages of up to 100. */
    'base.record_field.list': { input: CustomFieldListIn; output: CustomFieldPage };
    /** Changes or deactivates a field of the business's own, by its id or current name; only what is sent changes. Its type cannot change once records have values in it, and a select keeps at least one option. */
    'base.record_field.update': { input: CustomFieldPatchIn; output: CustomFieldRow };
    /** A page of what is new in ERPlora, newest first: each change the businesses notice, as something new, an improvement or a fix, in the person's language. The same for every business: they say nothing of it. */
    'base.release_note.list': { input: ReleaseNoteListIn; output: ReleaseNoteListOut };
    /** Gives a person a role of the business's own, or returns them to the role of their invitation. Their open devices follow what they may do now, without signing in again. Other basic roles are given on erplora.com. Refused for the owner, the accountancy firm, oneself and anyone who is not below the person who asks, or for a role that allows more than they may do. */
    'base.role.assign': { input: RoleAssignIn; output: RoleAssignOut };
    /** Makes a role of the business's own as a copy of another, basic or own, with a new name and description; it starts with what the other allows. It never allows more than the person who makes it may do. Change what it allows with base.role.update and give it to a person with base.role.assign. */
    'base.role.create': { input: RoleCreateIn; output: RoleRowOut };
    /** Deletes a role of the business's own, only while nobody of the business holds it. */
    'base.role.delete': { input: RoleIn; output: RoleDeleteOut };
    /** What one role allows, app by app: each permission in business words, whether the role does it, needs a manager's approval or not at all. Also what is still to review. Read only. With offset, the apps from that one on. */
    'base.role.detail': { input: RoleDetailIn; output: RoleDetailOut };
    /** The business's roles: erplora.com's basic ones from the top, then the business's own by name. Each with how many people hold it and how many permissions it gives. Filtered by a text. What each role allows, permission by permission, comes from base.role.detail. */
    'base.role.list': { input: RoleListIn; output: RoleListOut };
    /** Changes a role of the business's own: its name, its description or what it allows, permission by permission; only what is sent changes. Every open device of the business reads the change at once. A basic role is never changed, nor the role the person who asks holds, and none is given more than they may do. */
    'base.role.update': { input: RoleUpdateIn; output: RoleRowOut };
    /** An address of erplora.com with a one-use pass of the person, valid for a minute, to this business's plan or its panel. erplora.com checks again that the account is a member. There is no plan on ERPlora's own business. */
    'base.saas_pass.create': { input: SaasPassIn; output: SaasPassOut };
    /** A fingerprint of what the session may do on this scope (its permissions, which every live re-run reads again from the person's role, the name of that role and what a manager may approve for them): when erplora.com or the business changes it, the device's open app sees the key change and reads ``base.session.me`` again, so its menu and the screen in front follow the new role without signing in again. A hash, so the stream carries a few bytes and only when it changes. The Home's permission, which every role of the business holds: a live query needs one. */
    'base.session.access': { input: Record<string, never>; output: SessionAccessOut };
    /** ``shell_access``'s ``switch_user`` and ``idle_minutes`` for the device that asks, followed live: when somebody of the business chooses a PIN or loses theirs, people come or go, the business changes its PIN pad, or this device stops being a shared one, a till already open offers «Switch user» and counts with the new minutes without reloading. The Home's permission, which every role of the business holds: a live query needs one. */
    'base.session.idle': { input: Record<string, never>; output: SessionIdleOut };
    /** The Home's checklist for setting up the business: each step of the platform and of the apps on, and whether it is done. Also how many are still pending or block invoicing. Each step names the screen that completes it. A step that is not the person's task comes as unavailable. The list goes by its title. A step's title and description say what it asks for, never what the business has now: done only says it is met, also when there are several, and how many there are comes from the step's app. */
    'base.setup.status': { input: Record<string, never>; output: SetupStatusOut };
    /** One file of the person's conversation with support, in base64 to download; erplora.com checks it belongs to their account. */
    'base.support.attachment': { input: SupportAttachmentIn; output: SupportAttachmentFileOut };
    /** The person's conversation with ERPlora's support, the latest messages from the oldest to the newest. The same on erplora.com and in all their businesses; older ones with before. */
    'base.support.messages': { input: SupportMessagesIn; output: SupportMessagesOut };
    /** Marks the person's conversation with support as read, on erplora.com first; when it cannot be reached, it stays unread on both sides. */
    'base.support.read': { input: Record<string, never>; output: SupportUnreadOut };
    /** Reports a problem to ERPlora's support with a subject, what happened and the screen the person was on, and says where support will answer. The text is never logged. Only for a person who entered with their erplora.com account, never with a PIN. */
    'base.support.report': { input: SupportReportIn; output: SupportReportOut };
    /** Sends ERPlora's support a message of the person, with words, files or both; the account, the business and the screen go with it. Kept by erplora.com, which limits how many an hour and mails it to the support team. Support answers in the same conversation and by email. Only for a person who entered with their erplora.com account, never with a PIN. */
    'base.support.send': { input: SupportSendIn; output: SupportMessageOut };
    /** How many answers of support the person has not read and which was the last; live, so an open conversation reads itself again when support answers. */
    'base.support.unread': { input: Record<string, never>; output: SupportUnreadOut };
    /** Whether ERPlora's support may enter the business, who changed that last, and the last times support entered. Off until someone who runs the business turns it on. */
    'base.support_access.get': { input: Record<string, never>; output: SupportAccessOut };
    /** Lets ERPlora's support enter the business, or stops it: saved at once with who changed it; turned off, support leaves the business at once. */
    'base.support_access.update': { input: SupportAccessUpdateIn; output: SupportAccessOut };
    /** The cards the apps on add to the usage and plan page of System that this person may see, each with the component that paints it. */
    'base.system.cards': { input: Record<string, never>; output: SystemCardsOut };
    /** The release the business's Hub runs (its commit, short) and when it was published; never made up when not known. The Hub updates itself: nobody installs anything. */
    'base.system.status': { input: Record<string, never>; output: SystemStatusOut };
    /** The panels this person may put on the Home's board, of the apps on and the business's kind of shop, with the query that feeds each one. */
    'base.widget.list': { input: Record<string, never>; output: WidgetListOut };
  }
}
