import { vi } from 'vitest';

/** Stubs a ResizeObserver the test drives: what it observes is `width` wide, read when it starts observing (as a real
 *  one does) and again on every `resize`. */
export function stubResizeObserver(width = 1000) {
  const observers = new Set<FakeObserver>();
  let current = width;
  class FakeObserver {
    targets: Element[] = [];
    constructor(private readonly callback: ResizeObserverCallback) {
      observers.add(this);
    }
    observe(target: Element) {
      this.targets.push(target);
      this.fire();
    }
    unobserve(target: Element) {
      this.targets = this.targets.filter((t) => t !== target);
    }
    // A real observer observes again after `disconnect`.
    disconnect() {
      this.targets = [];
    }
    // A real observer that follows nothing says nothing.
    fire() {
      if (!this.targets.length) return;
      const entries = this.targets.map((target) => ({ target, contentRect: { width: current } }));
      this.callback(entries as unknown as ResizeObserverEntry[], this as unknown as ResizeObserver);
    }
  }
  vi.stubGlobal('ResizeObserver', FakeObserver);
  return {
    resize(now: number) {
      current = now;
      observers.forEach((observer) => observer.fire());
    },
    /** What the observers are following now. */
    observed: () => [...observers].flatMap((observer) => observer.targets),
  };
}
