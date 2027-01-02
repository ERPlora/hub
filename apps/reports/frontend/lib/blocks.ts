import type { BlockOut } from '../../../../frontend/generated/operation-types/reports';

function numbered(blocks: readonly BlockOut[]): BlockOut[] {
  return blocks.map((block, index) => ({ ...block, position: index + 1 }));
}

/** The Hub answers a block without its result when someone else calculated it last: the one on screen stays. */
export function keepResult(answered: BlockOut, shown: BlockOut | undefined): BlockOut {
  return answered.result || !shown ? answered : { ...answered, result: shown.result };
}

export function keepResults(answered: readonly BlockOut[], shown: readonly BlockOut[]): BlockOut[] {
  return answered.map((block) => keepResult(block, shown.find((item) => item.id === block.id)));
}

export function replaceBlock(blocks: readonly BlockOut[], changed: BlockOut): BlockOut[] {
  return blocks.map((block) => (block.id === changed.id ? keepResult(changed, block) : block));
}

/** A copy already on screen (saving after a lost answer brings it) takes its place again, never twice. */
export function addCopy(blocks: readonly BlockOut[], copy: BlockOut): BlockOut[] {
  const next = blocks.filter((block) => block.id !== copy.id);
  next.splice(Math.max(0, Math.min(copy.position - 1, next.length)), 0, copy);
  return numbered(next);
}

export function moveBlock(blocks: readonly BlockOut[], id: string, position: number): BlockOut[] {
  const block = blocks.find((item) => item.id === id);
  if (!block) return [...blocks];
  const next = blocks.filter((item) => item.id !== id);
  next.splice(Math.max(0, Math.min(position - 1, next.length)), 0, block);
  return numbered(next);
}

export function removeBlock(blocks: readonly BlockOut[], id: string): BlockOut[] {
  return numbered(blocks.filter((block) => block.id !== id));
}
