// Types of publishing a menu online and of the menus' public page (COMBO-F16, F17), beside `operations.d.ts`: from
// apps/combo/schemas/publishing.py and schemas/public.py, written by hand as that file. The page's read has no route of
// the team's API: the page calls it through base's public door.
import type { ComboDetailOut, ComboRefIn } from './operations';

/** A menu as its builder reads it (`combo.combo.get`): with the address of the menus' public page. */
export interface ComboViewOut extends ComboDetailOut {
  page_url: string;
}

export interface ComboPublishIn extends ComboRefIn {
  is_published: boolean;
}

/** How a menu is left once published or taken off: whether it shows (on sale and on the till) and where. */
export interface ComboPublishedOut {
  id: string;
  name: string;
  is_active: boolean;
  is_published: boolean;
  sellable: boolean;
  page_url: string;
}

export interface PublicChoiceOut {
  id: string;
  product_name: string;
  /** Cents it adds to the closed price; 0: nothing. */
  price_delta: number;
  allergens: string[];
}

export interface PublicCourseOut {
  id: string;
  name: string;
  options: PublicChoiceOut[];
}

export interface PublicComboOut {
  id: string;
  name: string;
  price: number;
  /** `''`: no photo. */
  image_url: string;
  groups: PublicCourseOut[];
}

export interface PublicPageOut {
  business_name: string;
  logo_url: string;
  menus: PublicComboOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'combo.combo.set_published': { input: ComboPublishIn; output: ComboPublishedOut };
    'combo.public.menu': { input: Record<string, never>; output: PublicPageOut };
  }
}
