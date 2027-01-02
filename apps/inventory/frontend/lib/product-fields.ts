// The product's own fields as its form holds them (ProductFormModal): what it opens with, as a person types it (a new one
// as the model of a new product starts it), and what an edit sends, which is only what changed.
import { type AllergenCode, decimalFieldText, moneyFieldText, type OperationRules } from '@erplora/ui/components';
import type { InputOf, OutputOf } from '@erplora/ui/sdk';

import type { Money } from './format';

type Product = OutputOf<'inventory.product.list'>['rows'][number];
type ProductPatch = InputOf<'inventory.product.update'>;
type NewProduct = Omit<InputOf<'inventory.product.create'>, 'attempt_key' | 'field_values'>;

export interface Fields {
  name: string;
  sku: string;
  price: string;
  cost: string;
  initialStock: string;
  threshold: string;
  ean13: string;
  description: string;
  type: Product['product_type'];
  /** The item's own decision; `null` follows the hub. */
  track: boolean | null;
  unit: Product['unit'];
  boxWeight: string;
  tax: string;
  categories: string[];
  allergens: AllergenCode[];
  website: boolean;
}

/** The amounts and quantities of the form, read as the API takes them; a quantity left empty is none. */
export interface Figures {
  price: number;
  cost: number;
  initial: string | null;
  threshold: string | null;
  box: string | null;
}

/** What a new product's form opens with: empty, with the type, the unit and the website as the model of a new one
 *  starts them. */
export function newProduct(rules: OperationRules): Fields {
  const blank = rules.blank();
  return {
    name: '',
    sku: '',
    price: '',
    cost: '',
    initialStock: '',
    threshold: '',
    ean13: '',
    description: '',
    type: blank.product_type as Fields['type'],
    track: null,
    unit: blank.unit as Fields['unit'],
    boxWeight: '',
    tax: '',
    categories: [],
    allergens: [],
    website: blank.show_on_website === true,
  };
}

/** What the form of `product` opens with, as a person types it. */
export function fieldsOf(product: Product, locale: string, money: Money | undefined): Fields {
  return {
    name: product.name,
    sku: product.sku,
    price: moneyFieldText(product.price, locale, money),
    cost: moneyFieldText(product.cost, locale, money),
    initialStock: '',
    threshold: decimalFieldText(product.low_stock_threshold, locale),
    ean13: product.ean13 ?? '',
    description: product.description,
    type: product.product_type,
    track: product.track_stock,
    unit: product.unit,
    boxWeight: decimalFieldText(product.box_weight, locale),
    tax: product.tax_category_key ?? '',
    categories: [...product.category_ids],
    allergens: [...product.allergens],
    website: product.show_on_website,
  };
}

interface Edit {
  was: Fields;
  now: Fields;
}

/** The figures of an edit of `product` that changed: they are compared as the API reads them. */
function figuresChanged(product: Product, { was, now }: Edit, values: Figures): Partial<ProductPatch> {
  return {
    ...(values.price !== product.price ? { price: values.price } : {}),
    ...(values.cost !== product.cost ? { cost: values.cost } : {}),
    ...(values.threshold !== null && Number(values.threshold) !== Number(product.low_stock_threshold) ? { low_stock_threshold: values.threshold } : {}),
    ...(now.boxWeight !== was.boxWeight ? { box_weight: values.box } : {}),
  };
}

/** What an edit of `product` sends: only what changed. */
export function patchOf(product: Product, edit: Edit, values: Figures): ProductPatch {
  const { was, now } = edit;
  return {
    id: product.id,
    ...(now.name.trim() !== was.name ? { name: now.name.trim() } : {}),
    ...figuresChanged(product, edit, values),
    ...(now.ean13.trim() !== was.ean13 ? { ean13: now.ean13.trim() } : {}),
    ...(now.description !== was.description ? { description: now.description } : {}),
    ...(now.tax !== was.tax ? { tax_category_key: now.tax } : {}),
    ...(now.unit !== was.unit ? { unit: now.unit } : {}),
    ...(now.track !== was.track && now.track !== null ? { track_stock: now.track } : {}),
    ...(now.categories.join() !== was.categories.join() ? { category_ids: now.categories } : {}),
    ...(now.allergens.join() !== was.allergens.join() ? { allergens: now.allergens } : {}),
    ...(now.website !== was.website ? { show_on_website: now.website } : {}),
  };
}

/** The form's values by the name the server gives each datum: what the rules of its operation judge. An empty price
 *  goes as 0. */
export const namedOf = (now: Fields): Record<string, unknown> => ({
  name: now.name,
  sku: now.sku,
  price: now.price.trim() || '0',
  cost: now.cost,
  initial_stock: now.initialStock,
  low_stock_threshold: now.threshold,
  ean13: now.ean13,
  description: now.description,
  product_type: now.type,
  unit: now.unit,
  box_weight: now.boxWeight,
  tax_category_key: now.tax,
  track_stock: now.track,
  show_on_website: now.website,
});

/** What a new product sends: every field, a quantity left empty none (the server starts its stock at 0 and its
 *  threshold at the business's), and a service never decides stock control. */
export function createdOf(now: Fields, values: Figures): NewProduct {
  return {
    name: now.name.trim(),
    sku: now.sku.trim(),
    price: values.price,
    cost: values.cost,
    tax_category_key: now.tax,
    ...(values.initial === null ? {} : { initial_stock: values.initial }),
    ...(values.threshold === null ? {} : { low_stock_threshold: values.threshold }),
    ean13: now.ean13.trim() || null,
    description: now.description,
    product_type: now.type,
    unit: now.unit,
    box_weight: values.box,
    track_stock: now.type === 'service' ? null : now.track,
    category_ids: now.categories,
    allergens: now.allergens,
    show_on_website: now.website,
  };
}
