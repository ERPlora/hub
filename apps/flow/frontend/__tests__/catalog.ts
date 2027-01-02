// What `flow.catalog.read` answers in the tests: only what each one is about, the rest as the server says it when there is
// nothing to say.
import type { CatalogActionOut, CatalogEventOut, CatalogOut, FieldOut, ItemOut } from '../../../../frontend/generated/operation-types/flow';

type Given<T, K extends keyof T> = Partial<T> & Pick<T, K>;
type GivenField = Given<Omit<FieldOut, 'item'>, 'name'> & { item?: Given<ItemOut, 'type'> | null };
type GivenAction = Given<Omit<CatalogActionOut, 'fields'>, 'name' | 'app' | 'app_name'> & { fields?: GivenField[] };

export const fieldOf = ({ item = null, ...given }: GivenField): FieldOut => ({
  type: 'string',
  required: false,
  description: '',
  choices: [],
  by_id: null,
  item: item && { choices: [], words: null, by_id: null, ...item },
  ...given,
});

export const eventOf = (given: Given<CatalogEventOut, 'name' | 'app' | 'app_name'>): CatalogEventOut => ({ choices: {}, data: null, ...given });

export const actionOf = ({ fields = [], ...given }: GivenAction): CatalogActionOut => ({
  kind: 'command',
  description: '',
  outputs: [],
  output_choices: {},
  yes_no: [],
  assistant: false,
  ask_first: false,
  fields: fields.map(fieldOf),
  ...given,
});

export const catalogOf = (given: { events?: Parameters<typeof eventOf>[0][]; actions?: GivenAction[] } & Partial<Pick<CatalogOut, 'off_apps' | 'yes_no_words'>> = {}): CatalogOut => ({
  action_names: [],
  off_apps: [],
  yes_no_words: {},
  ...given,
  events: (given.events ?? []).map(eventOf),
  actions: (given.actions ?? []).map(actionOf),
});
