// Types of apps/service/schemas/service_images.py for the SDK; what they follow, in ./fields.d.ts.
import type { CatalogImage } from '../../../../base/frontend/operations/catalog_images';
import type { ServiceOut } from './catalog';
import type { ServiceRefIn } from './fields';

/** SERVICE-F34: `catalog:<folder>/<name>` of the shared library, or `''` for none (a `file:` is refused). */
export interface ServiceImageIn extends ServiceRefIn {
  image: string;
}

/** SERVICE-F35: a JPG, PNG or WebP of 2 MB at most, in base64; kept as a 512 × 512 WebP. */
export interface ServiceImageUploadIn extends ServiceRefIn {
  data_base64: string;
}

export interface ServiceImageSuggestIn extends ServiceRefIn {
  /** 1 to 20; 5 by default. */
  limit?: number;
}

/** SERVICE-F34: the library's best images for the service's name, titled in the business's language. */
export interface ServiceImageSuggestOut {
  service_id: string;
  query: string;
  rows: CatalogImage[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.service.set_image': { input: ServiceImageIn; output: ServiceOut };
    'service.service.upload_image': { input: ServiceImageUploadIn; output: ServiceOut };
    'service.service.suggest_image': { input: ServiceImageSuggestIn; output: ServiceImageSuggestOut };
  }
}
