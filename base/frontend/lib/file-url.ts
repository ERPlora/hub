import type { OpName } from '@erplora/ui/sdk';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import { rawUrl } from './files';

export function fileUrl(file: {
  path?: string;
  read?: { operation: string; params: Record<string, string> } | null;
}): string {
  if (!file.read) return rawUrl(file.path ?? '');
  const route = OPERATION_ROUTES[file.read.operation as OpName];
  if (!route) throw new Error(`files: unknown read operation ${file.read.operation}`);
  const query = new URLSearchParams(file.read.params).toString();
  return `${route.path}${query ? `?${query}` : ''}`;
}
