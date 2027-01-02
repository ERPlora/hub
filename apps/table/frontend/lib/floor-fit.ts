import type { FloorBox } from '@erplora/ui/components';

import { BOX, type Frame, type Size } from './floor';
import type { TableOut } from '../../../../frontend/generated/operation-types/table';

/** The smallest spread at which the label under each table is still read. */
const MIN_SPREAD = 1.7;
const MAX_SPREAD = 2.2;
const MAX_BOX = 1.3;
/** A table grows this much less than the gaps around it: a row keeps room for its labels under it. */
const BOX_GAP = 0.5;
/** A compact table (no label under it) grows with the spread by this much less: with its seats it stays inside its cell. */
const COMPACT_BOX = 0.9;
/** A table is never painted smaller than a finger (`--ep-touch-min`): below that the stage scrolls. */
const TOUCH_MIN = 48;
const MIN_COMPACT_SPREAD = TOUCH_MIN / (BOX * COMPACT_BOX);
const RECTANGLE_RATIO = 1.25;
const RECTANGLE_HEIGHT = 0.68;

export interface FloorFit {
  spread: number;
  box: number;
  plane: Size;
  /** The zone does not fit with the labels under its tables: they go without them. */
  compact: boolean;
}

function rounded(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function scaled(size: Size, spread: number): Size {
  return { w: rounded(size.w * spread), h: rounded(size.h * spread) };
}

/** Frames the zone in the stage: with each table's label under it while that fits, else with compact tables. When it
 *  may not go compact, the labels keep their legible size and a zone too large for the stage scrolls. */
export function fitPlan(content: Size, stage: Size, compactable = true): FloorFit {
  if (content.w <= 0 || content.h <= 0 || stage.w <= 0 || stage.h <= 0) {
    return { spread: 1, box: 1, plane: { ...content }, compact: false };
  }
  const available = Math.min(stage.w / content.w, stage.h / content.h);
  if (available >= MIN_SPREAD || !compactable) {
    const spread = Math.min(MAX_SPREAD, Math.max(MIN_SPREAD, available));
    return { spread, box: Math.min(MAX_BOX, spread - BOX_GAP), plane: scaled(content, spread), compact: false };
  }
  const spread = Math.max(MIN_COMPACT_SPREAD, available);
  return { spread, box: Math.min(MIN_SPREAD - BOX_GAP, spread * COMPACT_BOX), plane: scaled(content, spread), compact: true };
}

type Shaped = Pick<TableOut, 'shape' | 'width' | 'height'>;

/** A rectangle whose box is nearly square is painted flatter, so that it reads as a rectangle. */
function heightShare(table: Shaped): number {
  return table.shape === 'rectangle' && table.width / table.height < RECTANGLE_RATIO ? RECTANGLE_HEIGHT : 1;
}

export function paintedRatio(table: Shaped): number {
  return table.width / (table.height * heightShare(table));
}

/** Where a table is painted: its box spread from the corner of the painted frame, the table centred in it at its own scale. */
export function paintBox(table: TableOut, fit: FloorFit, corner: Pick<Frame, 'x' | 'y'>): FloorBox {
  const width = Math.max(TOUCH_MIN, table.width * fit.box);
  const height = Math.max(TOUCH_MIN, table.height * fit.box * heightShare(table));
  return {
    x: rounded((table.position_x - corner.x) * fit.spread + (table.width * fit.spread - width) / 2),
    y: rounded((table.position_y - corner.y) * fit.spread + (table.height * fit.spread - height) / 2),
    width: rounded(width),
    height: rounded(height),
    slot: rounded(table.width * fit.spread),
    unit: rounded(BOX * fit.box),
  };
}
