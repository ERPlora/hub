import { leaveWithoutAsking } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../__tests__/mount-base';
import { followOtherTabs } from './session-tabs';

vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), leaveWithoutAsking: vi.fn() }));

function pageOf(session?: string): Document {
  const doc = document.implementation.createHTMLDocument();
  if (session === undefined) return doc;
  const block = doc.createElement('script');
  block.id = 'hub-home';
  block.type = 'application/json';
  block.textContent = JSON.stringify({ access: { session } });
  doc.body.append(block);
  return doc;
}

/** The browser tells every other tab of a value that changes: here, the tabs are this window's listeners. */
function tellTheOtherTabs(): void {
  window.dispatchEvent(new Event('storage'));
}

describe('followOtherTabs — the tabs of one browser share the session', () => {
  let shared: Storage;
  const stops: (() => void)[] = [];
  const open = (session?: string) => {
    const reload = vi.fn();
    stops.push(followOtherTabs(pageOf(session), { reload, shared }));
    return reload;
  };

  beforeEach(() => {
    shared = memoryStorage();
  });
  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
  });

  it('a tab reloads, once, when another tab opens with a new session', () => {
    const left = open('marta');
    const switched = open('paula');
    tellTheOtherTabs();
    tellTheOtherTabs();
    expect(left).toHaveBeenCalledOnce();
    expect(switched).not.toHaveBeenCalled();
  });

  it('a tab with something unsaved loads again without the browser asking: who wrote it has left', () => {
    vi.mocked(leaveWithoutAsking).mockClear();
    const left = open('marta');
    left.mockImplementation(() => expect(leaveWithoutAsking).toHaveBeenCalledOnce());
    open('paula');
    expect(leaveWithoutAsking).not.toHaveBeenCalled();
    tellTheOtherTabs();
    expect(left).toHaveBeenCalledOnce();
  });

  it('another tab of the same session changes nothing', () => {
    const first = open('marta');
    const second = open('marta');
    tellTheOtherTabs();
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });

  it('a tab the browser had frozen finds out when it is looked at again', () => {
    const frozen = open('marta');
    open('paula');
    expect(frozen).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pageshow'));
    expect(frozen).toHaveBeenCalledOnce();
  });

  it('a page without a session neither tells nor follows', () => {
    const left = open('marta');
    const outside = open();
    tellTheOtherTabs();
    expect(left).not.toHaveBeenCalled();
    expect(outside).not.toHaveBeenCalled();
  });

  it('a browser that keeps nothing leaves each tab on its own', () => {
    const refuse = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    shared = Object.assign(memoryStorage(), { getItem: refuse, setItem: refuse });
    const tab = open('marta');
    expect(tellTheOtherTabs).not.toThrow();
    expect(tab).not.toHaveBeenCalled();
  });
});
