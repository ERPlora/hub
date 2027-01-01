// The requests of a page still to be answered (pending-requests.ts), with a page that only says its events.
import { EventEmitter } from 'node:events';

import type { Page, Request } from '@playwright/test';
import { describe, expect, it } from 'vitest';

import { pendingRequests } from './pending-requests';

const pageOf = () => new EventEmitter();
const request = (url: string, type = 'fetch') => ({ url: () => url, resourceType: () => type }) as unknown as Request;
const counted = (page: EventEmitter) => pendingRequests(page as unknown as Page);

describe('pendingRequests', () => {
  it('counts each request until it is answered or fails', () => {
    const page = pageOf();
    const pending = counted(page);
    const [form, script] = [request('http://a.test/api/task/tasks/form'), request('http://a.test/spa/TaskForm.js', 'script')];
    page.emit('request', form);
    page.emit('request', script);
    expect(pending.count()).toBe(2);
    page.emit('requestfinished', form);
    page.emit('requestfailed', script);
    expect(pending.count()).toBe(0);
  });

  it('leaves out the live stream, which stays open, and what the page asked before', () => {
    const page = pageOf();
    const pending = counted(page);
    page.emit('requestfinished', request('http://a.test/api/before'));
    page.emit('request', request('http://a.test/api/live?s=W10'));
    page.emit('request', request('http://a.test/events', 'eventsource'));
    expect(pending.count()).toBe(0);
  });

  it('once stopped hears nothing more', () => {
    const page = pageOf();
    const pending = counted(page);
    pending.stop();
    page.emit('request', request('http://a.test/api/task/tasks'));
    expect(pending.count()).toBe(0);
    expect(page.eventNames()).toEqual([]);
  });
});
