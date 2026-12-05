import { beforeEach, describe, expect, it, vi } from 'vitest';

import { saveReportExport } from './exports';

const mocks = vi.hoisted(() => ({
  saveFile: vi.fn<(filename: string, blob: Blob, t: unknown) => Promise<boolean>>(async () => true),
}));
vi.mock('../../../../base/frontend/lib/download', () => ({ saveFile: mocks.saveFile }));

describe('report exports', () => {
  beforeEach(() => mocks.saveFile.mockClear());

  it('decodes the server file and hands it to the shared download', async () => {
    const t = (key: string) => key;
    await saveReportExport({
      filename: 'november.pdf',
      content_type: 'application/pdf',
      content_base64: btoa('%PDF-1.7'),
    }, t);
    expect(mocks.saveFile).toHaveBeenCalledOnce();
    const [filename, blob, translate] = mocks.saveFile.mock.calls[0];
    expect(filename).toBe('november.pdf');
    expect(blob.type).toBe('application/pdf');
    expect(await blob.text()).toBe('%PDF-1.7');
    expect(translate).toBe(t);
  });
});
