// Types of apps/flow/schemas/catalog.py for the SDK; what they follow, in ./fields.d.ts.

export interface CatalogEventOut {
  name: string;
  app: string;
  app_name: string;
}

export interface FieldOut {
  name: string;
  type: string;
  required: boolean;
  description: string;
  choices: string[];
  /** The datum that takes by its id the record this one says in words: the action takes it either way, never both. */
  by_id?: string | null;
  /** The words its action gives this datum itself, in the reader's language; none: the editor's common word. */
  title?: string | null;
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
  /** The words it gives what it leaves itself, by path; a path without them goes by the editor's common word. */
  output_titles?: Record<string, string>;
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
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.catalog.read': { input: { apps?: string[]; names?: string[]; only_names?: boolean }; output: CatalogOut };
  }
}
