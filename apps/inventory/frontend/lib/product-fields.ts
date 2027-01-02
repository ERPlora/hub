// The product's own fields as its form holds them (ProductFormModal): what it opens with, as a person types it, and what
// an edit sends, which is only what changed.
import { type AllergenCode, decimalFieldText, moneyFieldText } from '@erplora/ui/components';
import type { InputOf } from '@erplora/ui/sdk';

import type { Money } from './format';
import type { ProductDetailOut, ProductListRow, ProductOut } from '../../../../frontend/generated/operation-types/inventory';

type Product = ProductOut & Partial<Pick<ProductListRow, 'field_values'> & Pick<ProductDetailOut, 'custom_fields'>>;
type ProductPatch = InputOf<'inventory.product.update'>;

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

/** The amounts and quantities of the form, read as the API takes them. */
export interface Figures {
  price: number;
  cost: number;
  initial: string;
  threshold: string;
  box: string | null;
}

/** What a new product's form opens with. */
const NEW_PRODUCT: Readonly<Fields> = {
  name: '',
  sku: '',
  price: '',
  cost: '',
  initialStock: '',
  threshold: '',
  ean13: '',
  description: '',
  type: 'physical',
  track: null,
  unit: 'ud',
  boxWeight: '',
  tax: '',
  categories: [],
  allergens: [],
  website: true,
};

export function fieldsOf(product: Product | null, locale: string, money: Money | undefined): Fields {
  if (!product) return { ...NEW_PRODUCT, categories: [], allergens: [] };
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
    ...(Number(values.threshold) !== Number(product.low_stock_threshold) ? { low_stock_threshold: values.threshold } : {}),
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
