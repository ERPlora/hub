// Test data of the group form's «Applies to»: what `modifier.link.catalog` answers for «Sauces», which carries the
// Burgers category and the Nuggets, and the same catalog for a new group, with nothing marked.
import type { LinkCatalogOut } from '../../../../frontend/generated/operation-types/modifier';

export const CATALOG: LinkCatalogOut = {
  categories: [
    { id: 'c1', name: 'Burgers', linked: true },
    { id: 'c2', name: 'Starters', linked: false },
  ],
  products: [
    { id: 'p1', name: 'Fries', sku: 'FRI-01', linked: false },
    { id: 'p2', name: 'Nuggets', sku: 'NUG-01', linked: true },
  ],
};

export const FREE: LinkCatalogOut = {
  categories: CATALOG.categories.map((entry) => ({ ...entry, linked: false })),
  products: CATALOG.products.map((entry) => ({ ...entry, linked: false })),
};
