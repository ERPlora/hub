// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface CatalogEntryOut {
  /** The category's or the product's id. */
  id: string;
  /** Its name, as Inventory shows it. */
  name: string;
  /** Whether the group asked for applies to it. */
  linked: boolean;
}

export interface CatalogProductOut {
  /** The category's or the product's id. */
  id: string;
  /** Its name, as Inventory shows it. */
  name: string;
  /** Whether the group asked for applies to it. */
  linked: boolean;
  /** The product's SKU: two products may share a name, never a SKU. */
  sku: string;
}

export interface CategoryRefIn {
  /** The category's id. */
  id?: string | null;
  /** The category's name, when its id is not known. */
  category?: string | null;
}

export interface CategoryRefOut {
  /** The category's id. */
  id: string;
  /** Its name, as Inventory shows it. */
  name: string;
}

export interface DeletedOut {
  /** What was deleted. */
  id: string;
}

export interface GroupIn {
  /** The group's name, unique in the business (e.g. «Sauces»). */
  name: string;
  /** Its name on the kitchen ticket; empty = the name. */
  kitchen_name?: string;
  /** How many options must be chosen at least; 1 or more makes the group required. */
  min_choices?: number;
  /** How many options may be chosen at most; 0 = no ceiling, otherwise not below the minimum. */
  max_choices?: number;
  /** True: the same option may be chosen more than once. */
  allow_repeat?: boolean;
  /** Where the group shows in the till: lower first. */
  sort_order?: number;
}

export interface GroupListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name or of the kitchen name. */
  search?: string | null;
  /** Part of the name. */
  name?: string | null;
  /** Only required groups (true: minimum 1 or more) or only optional ones (false). */
  required?: boolean | null;
  /** Order (by order then name by default); a leading '-' reverses it. */
  sort?: 'name' | '-name' | 'sort_order' | '-sort_order' | 'min_choices' | '-min_choices' | 'max_choices' | '-max_choices' | 'option_count' | '-option_count' | 'link_count' | '-link_count';
}

export interface GroupOut {
  /** The group's id. */
  id: string;
  /** Name. */
  name: string;
  /** Name on the kitchen ticket; empty = the name. */
  kitchen_name: string;
  /** Options to choose at least; 1 or more = required. */
  min_choices: number;
  /** Options to choose at most; 0 = no ceiling. */
  max_choices: number;
  /** The same option may be chosen more than once. */
  allow_repeat: boolean;
  /** True when the minimum is 1 or more. */
  is_required: boolean;
  /** What the kitchen ticket reads: its kitchen name, else its name. */
  ticket_name: string;
  /** Its choice rule in the reader's words: «Optional» or «Required (min. 1)», then «max. 2» with a ceiling and «repeats» when an option can be chosen more than once. */
  choice_rule: string;
  /** Order in the till. */
  sort_order: number;
  /** How many options it has. */
  option_count: number;
  /** How many of them come chosen by default. */
  default_count: number;
  /** How many live products and categories it hangs from. */
  link_count: number;
  /** When it was created. */
  created_at: string;
  /** When it was last changed. */
  updated_at: string;
}

/** Only the fields sent are changed; ``null`` leaves one as it is. */
export interface GroupPatchIn {
  /** The group's id. */
  id?: string | null;
  /** The group's name, when its id is not known (e.g. «Sauces»). */
  group?: string | null;
  /** New name. */
  name?: string | null;
  /** New kitchen name; empty = the name. */
  kitchen_name?: string | null;
  /** New minimum; 1 or more makes it required. */
  min_choices?: number | null;
  /** New maximum; 0 = no ceiling. */
  max_choices?: number | null;
  /** Whether the same option may be chosen more than once. */
  allow_repeat?: boolean | null;
  /** New order. */
  sort_order?: number | null;
}

export interface GroupRefIn {
  /** The group's id. */
  id?: string | null;
  /** The group's name, when its id is not known (e.g. «Sauces»). */
  group?: string | null;
}

export interface LinkCatalogIn {
  /** The group whose links are marked; without it, nothing is marked. */
  group_id?: string | null;
}

export interface LinkCatalogOut {
  /** Inventory's categories that are not deleted, by name. */
  categories: CatalogEntryOut[];
  /** Inventory's products that are not deleted, by name. */
  products: CatalogProductOut[];
}

export interface LinkDetailOut {
  /** The link's id. */
  id: string;
  /** The group. */
  group_id: string;
  /** The group's name. */
  group_name: string;
  /** product or category. */
  target_kind: 'product' | 'category';
  /** The product, when it hangs from one. */
  product_id: string | null;
  /** The product's name. */
  product_name: string | null;
  /** The product's SKU. */
  product_sku: string | null;
  /** The category, when it hangs from one. */
  category_id: string | null;
  /** The category's name. */
  category_name: string | null;
  /** When it was linked. */
  created_at: string;
  /** How a person tells it apart: its group and what it hangs from, «Sauces · Burger». */
  label: string;
}

export interface LinkIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** The category's id. */
  category_id?: string | null;
  /** The category's name, when its id is not known. */
  category?: string | null;
  /** The group's id. */
  group_id?: string | null;
  /** The group's name, when its id is not known (e.g. «Sauces»). */
  group?: string | null;
}

export interface LinkListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the links of this group. */
  group_id?: string | null;
  /** Only the links of the group with this name. */
  group?: string | null;
  /** Only the links to this product. */
  product_id?: string | null;
  /** Only the links to this category. */
  category_id?: string | null;
}

export interface LinkOut {
  /** The link's id. */
  id: string;
  /** The group. */
  group_id: string;
  /** The group's name. */
  group_name: string;
  /** product or category. */
  target_kind: 'product' | 'category';
  /** The product, when it hangs from one. */
  product_id: string | null;
  /** The product's name. */
  product_name: string | null;
  /** The product's SKU. */
  product_sku: string | null;
  /** The category, when it hangs from one. */
  category_id: string | null;
  /** The category's name. */
  category_name: string | null;
  /** When it was linked. */
  created_at: string;
}

export interface LinkRefIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** The category's id. */
  category_id?: string | null;
  /** The category's name, when its id is not known. */
  category?: string | null;
  /** The link's id. */
  id?: string | null;
  /** The group's id. */
  group_id?: string | null;
  /** The group's name, when its id is not known. */
  group?: string | null;
}

export interface LinkReplaceIn {
  /** The group's id. */
  group_id?: string | null;
  /** The group's name, when its id is not known (e.g. «Sauces»). */
  group?: string | null;
  /** Every category the group applies to, by id: the ones it applies to now and are left out stop carrying it; empty, none. */
  category_ids?: string[];
  /** Every product the group applies to, by id: the ones it applies to now and are left out stop carrying it; empty, none. */
  product_ids?: string[];
}

export interface OptionDetailOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The option's id. */
  id: string;
  /** Its group. */
  group_id: string;
  /** Its group's name. */
  group_name: string;
  /** Name, as the customer reads it. */
  name: string;
  /** Name on the kitchen ticket; empty = the name. */
  kitchen_name: string;
  /** Supplement in cents; negative = a discount. */
  price_delta: number;
  /** Key of its own tax category; null = the dish's. */
  tax_category_key: string | null;
  /** Its own tax category's name, in the reader's language. */
  tax_category_name: string | null;
  /** Comes chosen when the till opens the group. */
  is_default: boolean;
  /** Order in its group. */
  sort_order: number;
  /** When it was created. */
  created_at: string;
  /** When it was last changed. */
  updated_at: string;
  /** How a person tells it apart: its name and its group, «Large (Drinks)». */
  label: string;
}

export interface OptionIn {
  /** The group's id. */
  group_id?: string | null;
  /** The group's name, when its id is not known (e.g. «Extras»). */
  group?: string | null;
  /** The option's name, unique in its group (e.g. «Cheese»). */
  name: string;
  /** Its name on the kitchen ticket (e.g. «+CHEESE»); empty = the name. */
  kitchen_name?: string;
  /** Its supplement in cents: positive charges more, negative is a discount, 0 is free. */
  price_delta: number;
  /** Only when it taxes differently from the dish: the key (e.g. product.generic) or the name of its own tax category, billed on a line of its own; empty = the dish's. */
  tax_category_key?: string;
  /** True: it comes chosen when the till opens the group. */
  is_default?: boolean;
  /** Where the option shows in its group: lower first. */
  sort_order?: number;
  /** The allergens it contains, by their codes, of the fourteen that must be declared (Regulation (EU) No 1169/2011, Annex II); none if it has none. */
  allergens?: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
}

export interface OptionListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the options of this group. */
  group_id?: string | null;
  /** Only the options of the group with this name. */
  group?: string | null;
  /** Part of the name or of the kitchen name. */
  search?: string | null;
  /** Order (by order then name by default); a leading '-' reverses it. */
  sort?: 'sort_order' | '-sort_order' | 'name' | '-name' | 'price_delta' | '-price_delta';
}

export interface OptionOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The option's id. */
  id: string;
  /** Its group. */
  group_id: string;
  /** Its group's name. */
  group_name: string;
  /** Name, as the customer reads it. */
  name: string;
  /** Name on the kitchen ticket; empty = the name. */
  kitchen_name: string;
  /** Supplement in cents; negative = a discount. */
  price_delta: number;
  /** Key of its own tax category; null = the dish's. */
  tax_category_key: string | null;
  /** Its own tax category's name, in the reader's language. */
  tax_category_name: string | null;
  /** Comes chosen when the till opens the group. */
  is_default: boolean;
  /** Order in its group. */
  sort_order: number;
  /** When it was created. */
  created_at: string;
  /** When it was last changed. */
  updated_at: string;
}

/** Only the fields sent are changed; ``null`` leaves one as it is; ``tax_category_key: ""`` clears it. */
export interface OptionPatchIn {
  /** The option's id. */
  id?: string | null;
  /** The option's name, when its id is not known (e.g. «No onion»). */
  option?: string | null;
  /** Its group's id, when two groups have an option with that name. */
  group_id?: string | null;
  /** Its group's name, when two groups have an option with that name. */
  group?: string | null;
  /** Its allergens, all of them, by their codes: they replace the ones it had; an empty list leaves it with none. */
  allergens?: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[] | null;
  /** New name. */
  name?: string | null;
  /** New kitchen name; empty = the name. */
  kitchen_name?: string | null;
  /** New supplement in cents (negative = a discount). */
  price_delta?: number | null;
  /** New own tax category (key or name); empty = back to the dish's. */
  tax_category_key?: string | null;
  /** Whether it comes chosen when the till opens the group. */
  is_default?: boolean | null;
  /** New order. */
  sort_order?: number | null;
}

export interface OptionRefIn {
  /** The option's id. */
  id?: string | null;
  /** The option's name, when its id is not known (e.g. «No onion»). */
  option?: string | null;
  /** Its group's id, when two groups have an option with that name. */
  group_id?: string | null;
  /** Its group's name, when two groups have an option with that name. */
  group?: string | null;
}

export interface OwnLineOut {
  /** The option billed on a line of its own. */
  option_id: string;
  /** Its group. */
  group_id: string;
  /** Its name, as the customer reads it (the receipt). */
  name: string;
  /** What the kitchen reads: its kitchen name, or its name. */
  kitchen_name: string;
  /** Key of its own tax category: the line's. */
  tax_category_key: string;
  /** Its unit price in cents, from the catalog (always more than zero). */
  price_delta: number;
  /** How many per unit of the dish: an option chosen twice is one line of 2; Sales multiplies it by the dish line's quantity. */
  quantity: number;
}

export interface Page_GroupOut_ {
  /** The rows of this page. */
  rows: GroupOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_LinkOut_ {
  /** The rows of this page. */
  rows: LinkOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_OptionOut_ {
  /** The rows of this page. */
  rows: OptionOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface PickOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The option chosen. */
  option_id: string;
  /** Its group. */
  group_id: string;
  /** Its group's name. */
  group_name: string;
  /** Its name, as the customer reads it (the receipt). */
  name: string;
  /** What the kitchen reads: its kitchen name, or its name. */
  kitchen_name: string;
  /** Its supplement in cents, from the catalog. */
  price_delta: number;
  /** Key of its own tax category; null = the dish's. */
  tax_category_key: string | null;
  /** True: it taxes differently from the product and is billed on a line of its own. */
  own_line: boolean;
}

export interface ResolveIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud). */
  product?: string | null;
  /** The ids of the options chosen, in the order they were chosen; an option repeated is chosen that many times. */
  option_ids?: string[];
}

export interface ResolveOut {
  /** The product. */
  product_id: string;
  /** Each choice, valued, in the order it was chosen. */
  picks: PickOut[];
  /** Cents to add to the line's unit price: the picks not on a line of their own. */
  folded_delta: number;
  /** The child lines of the dish line: one per option that taxes differently, with its quantity per unit of the dish. */
  own_lines: OwnLineOut[];
  /** What the kitchen ticket says under the dish: the kitchen names, «, »-joined. */
  kitchen_text: string;
}

export interface TargetGroupOut {
  /** The group's id. */
  id: string;
  /** Name. */
  name: string;
  /** Name on the kitchen ticket; empty = the name. */
  kitchen_name: string;
  /** Options to choose at least; 1 or more = required. */
  min_choices: number;
  /** Options to choose at most; 0 = no ceiling. */
  max_choices: number;
  /** The same option may be chosen more than once. */
  allow_repeat: boolean;
  /** True when the minimum is 1 or more. */
  is_required: boolean;
  /** Its options, in their order. */
  options: TargetOptionOut[];
}

export interface TargetIn {
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known (e.g. said aloud). */
  product?: string | null;
}

export interface TargetOptionOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The option's id: what the till sends back when it is chosen. */
  id: string;
  /** Name, as the customer reads it. */
  name: string;
  /** Name on the kitchen ticket; empty = the name. */
  kitchen_name: string;
  /** Supplement in cents; negative = a discount; 0 = free. */
  price_delta: number;
  /** Key of its own tax category; null = the dish's. */
  tax_category_key: string | null;
  /** Comes chosen when the sheet opens. */
  is_default: boolean;
}

export interface TargetOut {
  /** The product. */
  product_id: string;
  /** The product's name. */
  product_name: string;
  /** The groups it carries (its own and its categories'), each once, by order and name; a group without options is left out. */
  groups: TargetGroupOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'modifier.category.get': { input: CategoryRefIn; output: CategoryRefOut };
    'modifier.group.create': { input: GroupIn; output: GroupOut };
    'modifier.group.delete': { input: GroupRefIn; output: DeletedOut };
    'modifier.group.for_target': { input: TargetIn; output: TargetOut };
    'modifier.group.get': { input: GroupRefIn; output: GroupOut };
    'modifier.group.list': { input: GroupListIn; output: Page_GroupOut_ };
    /** Only the fields sent are changed; ``null`` leaves one as it is. */
    'modifier.group.update': { input: GroupPatchIn; output: GroupOut };
    'modifier.link.attach': { input: LinkIn; output: LinkOut };
    /** Every category and product Inventory has not deleted, by name, each marked when the group applies to it: what the group form's «Applies to» offers. No pages: the form lists them all. */
    'modifier.link.catalog': { input: LinkCatalogIn; output: LinkCatalogOut };
    'modifier.link.detach': { input: LinkRefIn; output: DeletedOut };
    'modifier.link.get': { input: LinkRefIn; output: LinkDetailOut };
    'modifier.link.list': { input: LinkListIn; output: Page_LinkOut_ };
    'modifier.link.replace': { input: LinkReplaceIn; output: GroupOut };
    'modifier.option.create': { input: OptionIn; output: OptionOut };
    'modifier.option.delete': { input: OptionRefIn; output: DeletedOut };
    'modifier.option.get': { input: OptionRefIn; output: OptionDetailOut };
    'modifier.option.list': { input: OptionListIn; output: Page_OptionOut_ };
    /** Only the fields sent are changed; ``null`` leaves one as it is; ``tax_category_key: ""`` clears it. */
    'modifier.option.update': { input: OptionPatchIn; output: OptionOut };
    'modifier.selection.resolve': { input: ResolveIn; output: ResolveOut };
  }
}
