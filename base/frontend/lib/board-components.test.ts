import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../__tests__/mount-base';
import { widget } from '../__tests__/home-fixtures';
import type { WidgetOut } from '../../../frontend/generated/operation-types/base';
import { appComponent } from './app-components';
import { boardComponents } from './board-components';

const REVENUE = widget('invoice.revenue', { default: true, component: 'RevenuePanel', operation: null });
const REVENUE_SMALL = widget('invoice.revenue_small', { component: 'RevenueFigure', operation: null });
const EXPENSES = widget('expense.month', { default: true, component: 'ExpensePanel', operation: null });
const OPEN_ITEMS = widget('demo.open_items', { default: true });

/** A page that opens on `path` and embeds `widgets` as the shell does (`widget-list`, base/spa.py). */
function page(path: string, widgets?: WidgetOut[]): Document {
  const doc = document.implementation.createHTMLDocument('hub');
  if (widgets) {
    const block = doc.createElement('script');
    block.id = 'widget-list';
    block.type = 'application/json';
    block.textContent = JSON.stringify({ widgets });
    doc.body.append(block);
  }
  return Object.defineProperty(doc, 'location', { value: { pathname: path } });
}

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe('the components of the Home board, loaded with the page', () => {
  it('a page that opens on the Home loads the components of the default panels that have one', () => {
    const doc = page('/', [OPEN_ITEMS, REVENUE, REVENUE_SMALL, EXPENSES]);
    expect(boardComponents(doc)).toEqual([appComponent('invoice', 'RevenuePanel'), appComponent('expense', 'ExpensePanel')]);
  });

  it("follows this browser's choice of panels, in its order", () => {
    localStorage.setItem('dashboard-hub', JSON.stringify(['expense.month', 'demo.open_items', 'invoice.revenue_small']));
    const doc = page('/', [OPEN_ITEMS, REVENUE, REVENUE_SMALL, EXPENSES]);
    expect(boardComponents(doc)).toEqual([appComponent('expense', 'ExpensePanel'), appComponent('invoice', 'RevenueFigure')]);
  });

  it('leaves out a component its app does not have', () => {
    const doc = page('/', [widget('invoice.gone', { default: true, component: 'NoSuchPanel', operation: null }), REVENUE]);
    expect(boardComponents(doc)).toEqual([appComponent('invoice', 'RevenuePanel')]);
  });

  it('loads none on a page that opens on another screen, or without the catalogue', () => {
    expect(boardComponents(page('/sale/pos', [REVENUE, EXPENSES]))).toEqual([]);
    expect(boardComponents(page('/'))).toEqual([]);
  });
});
