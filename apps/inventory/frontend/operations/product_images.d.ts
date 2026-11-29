// Types of apps/inventory/schemas/product_images.py for the SDK; what they follow, in ./fields.d.ts.
import type { CatalogImage } from '../../../../base/frontend/operations/catalog_images';
import type { ProductRefIn } from './fields';
import type { ProductOut } from './products';

/** INVENTORY-F30: `catalog:<folder>/<name>` of the shared library, or `''` for none (a `file:` is refused). */
export interface ProductImageIn extends ProductRefIn {
  image: string;
}

/** INVENTORY-F31: a JPG, PNG or WebP of 2 MB at most, in base64; kept as a 512 × 512 WebP. */
export interface ProductImageUploadIn extends ProductRefIn {
  data_base64: string;
}

export interface ProductImageSuggestIn extends ProductRefIn {
  /** 1 to 20; 5 by default. */
  limit?: number;
}

/** INVENTORY-F30: the library's best images for the product's name, titled in the business's language. */
export interface ProductImageSuggestOut {
  product_id: string;
  query: string;
  rows: CatalogImage[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product.set_image': { input: ProductImageIn; output: ProductOut };
    'inventory.product.upload_image': { input: ProductImageUploadIn; output: ProductOut };
    'inventory.product.suggest_image': { input: ProductImageSuggestIn; output: ProductImageSuggestOut };
  }
}
