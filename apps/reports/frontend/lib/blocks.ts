import type { BlockOut } from '../operations';

function numbered(blocks: readonly BlockOut[]): BlockOut[] {
  return blocks.map((block, index) => ({ ...block, position: index + 1 }));
}

export function replaceBlock(blocks: readonly BlockOut[], changed: BlockOut): BlockOut[] {
  return blocks.map((block) => (block.id === changed.id ? changed : block));
}

export function addCopy(blocks: readonly BlockOut[], copy: BlockOut): BlockOut[] {
  const next = [...blocks];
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
