// The menus' public page's way to base's public door (COMBO-F17): its one operation, posted under the business's slug,
// and the business's money from the page's own HTML. How the door sends an input and reads a refusal is base's
// (`base/frontend/lib/public-door.test.ts`).
import { describe, expect, it } from 'vitest';

import {
  DOOR_CONFIG as CONFIG,
  doorDeps as deps,
  doorDocument,
  jsonAnswer as json,
} from '../../../../base/frontend/__tests__/public-door-deps';
import { openDoor } from './door';

describe('the public door of the menus’ page', () => {
  it('posts the page’s read to its address under the business’s slug, never the team’s API', async () => {
    const d = deps(json(200, { business_name: 'Bar Pepe', logo_url: '', menus: [] }));
    const page = await openDoor(CONFIG, 'bar-pepe', d).api.call('combo.public.menu', {});
    expect(page.business_name).toBe('Bar Pepe');
    const [url, init] = d.fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/p/bar-pepe/api/combo.public.menu');
    expect(init.method).toBe('POST');
  });

  it('writes its prices in the business’s money, which the page’s HTML carries', () => {
    const d = deps(json(200, {}), doorDocument(JSON.stringify({ currency: 'PLN', currency_decimals: 2 })));
    expect(openDoor(CONFIG, 'bar-pepe', d).money.value).toEqual({ currency: 'PLN', decimals: 2 });
  });
});
