// What the Expenses specs share: the documents they upload.
import type { BrowserContext } from '@playwright/test';

/** A one-page PDF of an invoice named `name`, printed by the browser: what the fake provider reads as Iberdrola's. */
export async function documentPdf(context: BrowserContext, name: string): Promise<Buffer> {
  const document = await context.newPage();
  await document.setContent(`<h1>Iberdrola Clientes</h1><p>${name} · E2E-2026-01 · 121,00 €</p>`);
  const pdf = await document.pdf();
  await document.close();
  return pdf;
}
