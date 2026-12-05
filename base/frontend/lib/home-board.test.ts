import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../__tests__/mount-base';
import { widget } from '../__tests__/home-fixtures';
import { addToBoard, keepBoard, loadBoard } from './home-board';

const CATALOGUE = [widget('a.one', { default: true }), widget('a.two'), widget('b.three', { default: true })];
const stored = () => JSON.parse(localStorage.getItem('dashboard-hub') ?? 'null') as string[] | null;

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("this browser's board of the Home", () => {
  it('reads the choice this browser kept, and none while it chose nothing', () => {
    expect(loadBoard().value).toBeNull();
    localStorage.setItem('dashboard-hub', JSON.stringify(['a.two', 7, 'b.three']));
    expect(loadBoard().value).toEqual(['a.two', 'b.three']);
    localStorage.setItem('dashboard-hub', '{broken');
    expect(loadBoard().value).toBeNull();
  });

  it('adds a panel at the end of the choice, once, without asking for the catalogue', async () => {
    localStorage.setItem('dashboard-hub', JSON.stringify(['a.two']));
    const catalogue = vi.fn(async () => CATALOGUE);
    await addToBoard('reports.block.b1', catalogue);
    await addToBoard('reports.block.b1', catalogue);
    expect(stored()).toEqual(['a.two', 'reports.block.b1']);
    expect(catalogue).not.toHaveBeenCalled();
  });

  it("starts a board this browser has not chosen yet from the catalogue's defaults", async () => {
    await addToBoard('reports.block.b1', async () => CATALOGUE);
    expect(stored()).toEqual(['a.one', 'b.three', 'reports.block.b1']);
  });

  it('shows the change on a board already open', async () => {
    const open = loadBoard();
    await addToBoard('reports.block.b1', async () => CATALOGUE);
    expect(open.value).toEqual(['a.one', 'b.three', 'reports.block.b1']);
  });

  it('keeps the choice until the page closes when the browser refuses to store it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const refusing = { ...memoryStorage(), setItem: () => { throw new Error('QuotaExceededError'); } };
    vi.stubGlobal('localStorage', refusing);
    const open = loadBoard();
    keepBoard(['a.two']);
    expect(open.value).toEqual(['a.two']);
    expect(warn).toHaveBeenCalledWith('base: could not keep the board in this browser', expect.any(Error));
  });
});
