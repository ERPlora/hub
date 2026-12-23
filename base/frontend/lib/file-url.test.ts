import { describe, expect, it } from 'vitest';

import { fileUrl } from './file-url';

describe('fileUrl', () => {
  it('uses the app read operation and its params', () => {
    expect(fileUrl({ read: { operation: 'expense.expense.file', params: { id: 'e1' } } })).toBe('/api/expense/expenses/file?id=e1');
  });

  it('uses the base raw URL when the business owns the file', () => {
    expect(fileUrl({ path: 'Facturas/marzo.pdf' })).toBe('/api/files/raw?path=Facturas%2Fmarzo.pdf');
  });

  it('asks to show the file in the page, whoever owns it', () => {
    expect(fileUrl({ read: { operation: 'expense.expense.file', params: { id: 'e1' } } }, true)).toBe('/api/expense/expenses/file?id=e1&inline=true');
    expect(fileUrl({ path: 'marzo.pdf' }, true)).toBe('/api/files/raw?path=marzo.pdf&inline=true');
  });

  it('refuses an operation the generated client does not know', () => {
    expect(() => fileUrl({ read: { operation: 'unknown.file.read', params: {} } })).toThrow('unknown.file.read');
  });
});
