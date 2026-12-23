import type { OpName } from '@erplora/ui/sdk';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import { rawUrl } from './files';

/** Where the bytes of a file are read: at Files, or at the read of the app that shows it (`read`). `inline`: to show it
 *  in the page rather than download it. */
export function fileUrl(
  file: { path?: string; read?: { operation: string; params: Record<string, string> } | null },
  inline = false,
): string {
  if (!file.read) return rawUrl(file.path ?? '', inline);
  const route = OPERATION_ROUTES[file.read.operation as OpName];
  if (!route) throw new Error(`files: unknown read operation ${file.read.operation}`);
  const query = new URLSearchParams(file.read.params);
  if (inline) query.set('inline', 'true');
  return query.size ? `${route.path}?${query.toString()}` : route.path;
}
