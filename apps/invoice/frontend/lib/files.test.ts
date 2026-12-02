import { describe, expect, it } from 'vitest';

import { downloadable } from './files';

describe('downloadable', () => {
  it('turns the server’s file into the name and the bytes a download saves', async () => {
    const file = downloadable({ filename: 'PRE-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 x') });
    expect(file.filename).toBe('PRE-2026-000001.pdf');
    expect(file.blob.type).toBe('application/pdf');
    expect(await file.blob.text()).toBe('%PDF-1.7 x');
  });
});
