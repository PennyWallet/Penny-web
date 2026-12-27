/** Roadmap: R9.70 */
import { describe, expect, it, vi } from 'vitest';
import { watchForUpdate } from './app-update.js';

function open(pathname: string, controller: unknown = {}) {
  const worker = Object.assign(new EventTarget(), { controller });
  const page = new EventTarget();
  const reload = vi.fn();
  const offer = vi.fn();
  watchForUpdate({ worker, page, pathname: () => pathname, reload }, offer);
  return {
    reload,
    offer,
    touch: (type: string) => page.dispatchEvent(new Event(type)),
    update: () => worker.dispatchEvent(new Event('controllerchange')),
  };
}

describe('watchForUpdate', () => {
  it('reloads a page nobody has touched', () => {
    const p = open('/approve');
    p.update();
    expect(p.reload).toHaveBeenCalledOnce();
    expect(p.offer).not.toHaveBeenCalled();
  });

  it.each(['pointerdown', 'keydown', 'click'])('only offers it after a %s', (type) => {
    const p = open('/approve');
    p.touch(type);
    p.update();
    expect(p.reload).not.toHaveBeenCalled();
    expect(p.offer).toHaveBeenCalledOnce();
  });

  it.each(['/pay', '/pay/'])('never reloads %s, which can pay without a tap', (path) => {
    const p = open(path);
    p.update();
    expect(p.reload).not.toHaveBeenCalled();
    expect(p.offer).toHaveBeenCalledOnce();
  });

  it('ignores the first worker of a first visit, and still sees the update after it', () => {
    const p = open('/', null);
    p.update();
    expect(p.reload).not.toHaveBeenCalled();
    p.update();
    expect(p.reload).toHaveBeenCalledOnce();
  });

  it('does nothing in a browser without service workers', () => {
    const page = new EventTarget();
    expect(() =>
      watchForUpdate({ worker: undefined, page, pathname: () => '/', reload: vi.fn() }),
    ).not.toThrow();
  });
});
