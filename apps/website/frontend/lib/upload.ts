import type { ImageUploadValue, ImageUploader } from '@erplora/ui/components';

import { readAsBase64 } from '../../../../base/frontend/lib/upload';
import type { BaseImageUploadIn, ImageOut } from '../../../../frontend/generated/operation-types/website';

/** ImageUpload's `upload`, running `website.image.upload` through `run` (the page's `useCommand`). */
export function makeUploader(run: (input: BaseImageUploadIn) => Promise<ImageOut>): ImageUploader {
  return async (file: File): Promise<ImageUploadValue> => {
    const stored = await run({
      filename: file.name,
      content_type: file.type as BaseImageUploadIn['content_type'],
      data_base64: await readAsBase64(file),
    });
    return { id: stored.id, url: stored.url };
  };
}
