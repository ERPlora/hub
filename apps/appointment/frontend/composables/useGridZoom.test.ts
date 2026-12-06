// The size of «By professional · Day», as the zoom of the salon agendas (Phorest, Altegio, Fresha): from «more hours»
// to «more of each appointment», 60, 120, 180 or 240 px an hour, 120 until the person changes it; this device keeps
// the last one.
import { describe, expect, it } from 'vitest';

import { DEFAULT_ZOOM, useGridZoom, ZOOM_KEY, ZOOM_LEVELS } from './useGridZoom';

function memory(kept: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> & { kept: Record<string, string> } {
  return {
    kept,
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => {
      kept[key] = value;
    },
  };
}

describe('useGridZoom', () => {
  it('opens at 120 px an hour on a device that kept nothing', () => {
    const zoom = useGridZoom(memory());
    expect(ZOOM_LEVELS).toEqual([1, 2, 3, 4]);
    expect(DEFAULT_ZOOM).toBe(2);
    expect(zoom.pxPerMinute.value).toBe(2);
    expect(zoom.canZoomIn.value).toBe(true);
    expect(zoom.canZoomOut.value).toBe(true);
  });

  it('steps one size at a time and stops at either end', () => {
    const zoom = useGridZoom(memory());
    zoom.zoomIn();
    zoom.zoomIn();
    expect(zoom.pxPerMinute.value).toBe(4);
    expect(zoom.canZoomIn.value).toBe(false);
    zoom.zoomIn();
    expect(zoom.pxPerMinute.value, 'past the largest size nothing changes').toBe(4);

    for (let step = 0; step < 4; step += 1) zoom.zoomOut();
    expect(zoom.pxPerMinute.value).toBe(1);
    expect(zoom.canZoomOut.value).toBe(false);
    expect(zoom.canZoomIn.value).toBe(true);
  });

  it('this device keeps the last size and opens at it next time', () => {
    const storage = memory();
    useGridZoom(storage).zoomOut();
    expect(storage.kept[ZOOM_KEY]).toBe('1');
    expect(useGridZoom(storage).pxPerMinute.value).toBe(1);
  });

  it('a kept value that is no size opens at 120 px an hour', () => {
    for (const kept of ['7', '2.5', 'big', '']) {
      expect(useGridZoom(memory({ [ZOOM_KEY]: kept })).pxPerMinute.value, kept).toBe(2);
    }
  });

  it('a browser that keeps nothing (private mode) still zooms, at 120 px an hour each time it opens', () => {
    const refusing: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    const zoom = useGridZoom(refusing);
    expect(zoom.pxPerMinute.value).toBe(2);
    zoom.zoomIn();
    expect(zoom.pxPerMinute.value).toBe(3);
  });
});
