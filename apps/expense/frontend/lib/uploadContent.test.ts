import { describe, expect, it } from 'vitest';

import { fileOfSize } from '../__tests__/fixtures';
import { uploadContent } from './uploadContent';

const MB = 1024 * 1024;
const t = (key: string) => key;

describe('uploadContent', () => {
  it('gives the file in base64 up to 25 MB', async () => {
    expect(await uploadContent(fileOfSize('bill.pdf', 25 * MB), t)).toBe(btoa('%PDF-1.4'));
  });

  it('refuses a file over 25 MB without reading it', async () => {
    const heavy = fileOfSize('heavy.pdf', 25 * MB + 1);
    heavy.arrayBuffer = () => Promise.reject(new Error('read'));
    await expect(uploadContent(heavy, t)).rejects.toThrow('expense.upload.tooLarge');
  });
});
