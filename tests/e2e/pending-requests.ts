// What a page has asked and is still to be answered, from the moment it is counted: a press that brings nothing yet may be
// reading what its window shows.
import type { Page, Request } from '@playwright/test';

export interface PendingRequests {
  count: () => number;
  stop: () => void;
}

/** The stream of what is live stays open as long as the page. */
const staysOpen = (request: Request): boolean => request.resourceType() === 'eventsource' || new URL(request.url()).pathname === '/api/live';

export function pendingRequests(page: Page): PendingRequests {
  const asked = new Set<Request>();
  const starts = (request: Request): void => {
    if (!staysOpen(request)) asked.add(request);
  };
  const ends = (request: Request): void => void asked.delete(request);
  page.on('request', starts);
  page.on('requestfinished', ends);
  page.on('requestfailed', ends);
  return {
    count: () => asked.size,
    stop: () => {
      page.off('request', starts);
      page.off('requestfinished', ends);
      page.off('requestfailed', ends);
    },
  };
}
