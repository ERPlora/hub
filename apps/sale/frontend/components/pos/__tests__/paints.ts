// How many times each product tile of the till paints itself, by product id: what a change of chip costs on a slow
// tablet. It wraps the tile's render function, so it has to be called before mounting.
import { onTestFinished } from 'vitest';

import type { ProductOut } from '../../../../../../frontend/generated/operation-types/inventory';
import ProductTile from '../ProductTile.vue';

/** A compiled template's render: `(ctx, cache, props, …)`. */
type Render = (this: unknown, ...args: [unknown, unknown, { product: ProductOut }, ...unknown[]]) => unknown;

export function countTilePaints(): Map<string, number> {
  const paints = new Map<string, number>();
  const tile = ProductTile as unknown as { render: Render };
  const render = tile.render;
  tile.render = function (this: unknown, ...args) {
    const { id } = args[2].product;
    paints.set(id, (paints.get(id) ?? 0) + 1);
    return render.apply(this, args);
  };
  onTestFinished(() => {
    tile.render = render;
  });
  return paints;
}
