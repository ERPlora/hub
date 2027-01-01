// Types of base/schemas/operations.py for the SDK (`client.api.call`), written by hand: keep them in step with it and
// with `frontend/generated/operations.json`.
import type { AssistantField, Money, OperationFormModel } from '@erplora/ui/components';

/** `base.OperationDescribeOut`. */
export interface OperationsDescribed {
  /** The contract of each operation by its name: what it is for and the JSON Schema of its data. */
  operations: Record<string, Record<string, unknown>>;
  /** What was not told, and why. */
  notes: string[];
  /** The other operations of the app, to name the ones needed, as the index marks them and followed by what each is
   *  for when its description says it: `combo.combo.renew! — Change the dishes of a menu…`. */
  choose_from: string[];
}

/** `base.OperationFindOut`: the operations that fit best the words of a request. */
export interface OperationsFound {
  /** The contract of the best, by name. */
  operations: Record<string, Record<string, unknown>>;
  /** The tasks that fit best, each with what it calls, in order: `DEMO-F02 Add an item: demo.item.create`. */
  tasks: string[];
  /** Others that may fit, the best first, as `OperationsDescribed` lists its own. */
  choose_from: string[];
}

/** `base.DatumWords`: a datum an operation takes as the screens say it; a list, by what each of its items is. */
export interface DatumWords {
  /** Its name in the language of the person. */
  label: string;
  /** An amount, in the minor unit of its currency. */
  money: boolean;
  /** A figure that may carry decimals. */
  number: boolean;
  secret: boolean;
  /** The name of each value of a closed list, by its code. */
  options: Record<string, string>;
  /** The read that names its record: by which datum, with which others beside it, what of its answer is the name and
   *  which others beside it name the record instead. */
  refers: { read: string; param: string; name: string[]; within: string[]; unless: string[] } | null;
  /** Where the currency of the amounts beside it is: in its record or, with no read, in the datum itself. */
  currency: { read: string; param: string; code: string } | null;
  /** The data of an object. */
  fields: Record<string, DatumWords>;
  /** Never on the card: the key of an attempt or a datum of the system. */
  hidden: boolean;
  /** The datum beside it that names the operation whose words say this object (the data a step sends). */
  input_of: string | null;
}

/** The numbers of an answer that say another thing, by their path through its objects and lists (`rows.price`): an amount
 *  in the minor unit of its currency, or a day of the week, from Monday 0 or (ISO 8601) from Monday 1. */
export type AnswerMarks = Record<string, 'money' | 'weekday' | 'iso_weekday'>;

/** `base.OperationRefusal`. */
export interface OperationRefusal {
  /** `refused` when the person may not do it, `error` otherwise. */
  outcome: 'error' | 'refused';
  code: string;
  message: string;
  fields: Record<string, string> | null;
  /** The write that does the same with a manager's approval, when this person may ask for it. */
  approved_as: string | null;
}

/** `base.OperationReachOut`: what the role of the person reaches. */
export interface OperationReach {
  /** Whom the assistant serves and the writes their role does not let them run, by who can; empty for no person. */
  told: string;
  /** Those writes, by name: the page shows no card for one. */
  denied: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.operation.index': { input: Record<string, never>; output: { index: string } };
    'base.operation.describe': { input: { app: string; operations?: string[] }; output: OperationsDescribed };
    /** The same words in the two languages of the manuals, English and Spanish. */
    'base.operation.find': { input: { english: string; spanish: string }; output: OperationsFound };
    /** `money`, the business's currency, which the card's amounts are said in unless a datum names another. */
    'base.operation.words': { input: { operation: string }; output: { risk: 'normal' | 'high'; fields: Record<string, DatumWords>; answer: AnswerMarks; money: Money } };
    /** Each datum `operation` takes as a form paints it, in the order of its model and in the person's language. */
    'base.operation.form': { input: { operation: string }; output: OperationFormModel };
    /** The name of the record a datum of `operation` names (`datum`, by its path), as the person reads it; `beside`, the
     *  data of its own object as JSON. */
    'base.operation.name': { input: { operation: string; datum: string; value: string; beside?: string }; output: { name: string | null } };
    /** Why the write `operation` would refuse `input`, as far as it is known before it runs; it writes nothing. */
    'base.operation.check': { input: { operation: string; input: Record<string, unknown> }; output: { refused: OperationRefusal | null } };
    'base.operation.reach': { input: Record<string, never>; output: OperationReach };
    /** What the write `operation` will do with `input` (the data it would be sent with, as JSON), datum by datum as its
     *  card says it; none when its app declares no preview. */
    'base.operation.preview': { input: { operation: string; input: string }; output: { preview: AssistantField[] | null } };
  }
}
