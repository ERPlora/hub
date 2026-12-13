// What the group form reads and sends for «Applies to», as apps/modifier/schemas/links.py says it: the catalog of
// Inventory's categories and products, each marked when the group carries it, and the replacement of both lists at
// once, which answers the group. Checked by the type checker.
import type { InputOf, OutputOf } from '@erplora/ui/sdk';
import { describe, expectTypeOf, it } from 'vitest';

import type { GroupOut } from './operations';
import type { CatalogEntryOut, CatalogProductOut, LinkCatalogIn, LinkCatalogOut, LinkReplaceIn } from './operations-links';

describe('what a group applies to, from its form', () => {
  it('reads every category and product, marked for the group or for none', () => {
    expectTypeOf<InputOf<'modifier.link.catalog'>>().toEqualTypeOf<LinkCatalogIn>();
    expectTypeOf<LinkCatalogIn['group_id']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<OutputOf<'modifier.link.catalog'>>().toEqualTypeOf<LinkCatalogOut>();
    expectTypeOf<LinkCatalogOut['categories']>().toEqualTypeOf<CatalogEntryOut[]>();
    expectTypeOf<CatalogEntryOut>().toEqualTypeOf<{ id: string; name: string; linked: boolean }>();
    // Two products may share a name, never a SKU.
    expectTypeOf<LinkCatalogOut['products']>().toEqualTypeOf<CatalogProductOut[]>();
    expectTypeOf<CatalogProductOut>().toEqualTypeOf<{ id: string; name: string; sku: string; linked: boolean }>();
  });

  it('replaces both lists at once and answers the group', () => {
    expectTypeOf<InputOf<'modifier.link.replace'>>().toEqualTypeOf<LinkReplaceIn>();
    expectTypeOf<LinkReplaceIn['category_ids']>().toEqualTypeOf<string[] | undefined>();
    expectTypeOf<LinkReplaceIn['product_ids']>().toEqualTypeOf<string[] | undefined>();
    expectTypeOf<OutputOf<'modifier.link.replace'>>().toEqualTypeOf<GroupOut>();
  });
});
