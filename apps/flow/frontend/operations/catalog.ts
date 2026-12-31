// Types of apps/flow/schemas/catalog.py for the SDK; what they follow, in ./fields.ts.

/** A value a datum of an event, or one a step leaves, takes, as it is compared (`inbound`), with its words in the reader's language. */
export interface EventChoiceOut {
  value: string | number;
  label: string;
}

/** What a datum an event brings is: an amount in cents, a value of a list… */
export type DatumKind = 'amount' | 'choice' | 'yes_no' | 'date' | 'time' | 'date_time' | 'number' | 'id' | 'text' | 'empty';

export interface CatalogEventOut {
  name: string;
  app: string;
  app_name: string;
  /** The data it brings that only take the values of a list, by name (`direction`); absent or empty: none. */
  choices?: Record<string, EventChoiceOut[]>;
  /** Of an event read by its name (`names`), the data it brought the last time, by path, each with its name on the
   *  screens and what it is; empty: it has not happened here or brought nothing; `null` or absent: not read by its name. */
  data?: Record<string, { name: string; kind: DatumKind }> | null;
}

/** What each value of a list is. */
export interface ItemOut {
  type: string;
  choices: string[];
  /** Each value is a record: the datum that says it in words (`service`) and the one that takes it by its id. */
  words?: string | null;
  by_id?: string | null;
}

export interface FieldOut {
  name: string;
  type: string;
  required: boolean;
  description: string;
  choices: string[];
  /** The datum that takes by its id the record this one says in words: the action takes it either way, never both. */
  by_id?: string | null;
  /** Of an `array`, what each of its values is. */
  item?: ItemOut | null;
}

export interface CatalogActionOut {
  name: string;
  kind: 'command' | 'query';
  app: string;
  app_name: string;
  description: string;
  fields: FieldOut[];
  /** What a step of it leaves, by its path below the step: its fields, each object followed by what it holds
   *  (`item`, `item.unit_price`), never inside a list; a read's `found` and `count`. */
  outputs: string[];
  /** The `outputs` that only take the values of a list, by name (`priority`), each with its words; absent: none. */
  output_choices?: Record<string, EventChoiceOut[]>;
  /** The `outputs` that are a yes or a no (`is_active`, a read's `found`); absent: none. */
  yes_no?: string[];
  /** Whether «Ask the assistant» may use it (absent: it may not). */
  assistant?: boolean;
  /** Whether it needs a person's yes first: only «Ask the assistant» with «Ask me first» may use it (absent: no). */
  ask_first?: boolean;
}

export interface CatalogAppOut {
  app: string;
  app_name: string;
}

export interface CatalogOut {
  events: CatalogEventOut[];
  actions: CatalogActionOut[];
  /** The installed apps that are off in the business: what a saved automation may still name (hub#1054). */
  off_apps: CatalogAppOut[];
  /** How a yes and a no are written in the languages of the Hub, in lower case (`sí`, `true`), each with its value. */
  yes_no_words?: Record<string, boolean>;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.catalog.read': { input: { apps?: string[]; names?: string[]; only_names?: boolean }; output: CatalogOut };
  }
}
