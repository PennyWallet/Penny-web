import { describe, expect, it } from 'vitest';
import { checkOnStartup } from './startup-check.js';

/** Node has no Web Locks everywhere we run, so this follows the spec's rules: a queue per name, FIFO grants. */
function lockManager() {
  type Mode = 'shared' | 'exclusive';
  const held = new Set<{ mode: Mode }>();
  const queue: { mode: Mode; start: () => void }[] = [];
  const free = (mode: Mode) =>
    mode === 'exclusive' ? held.size === 0 : [...held].every((h) => h.mode === 'shared');
  const pump = () => {
    for (let next = queue[0]; next !== undefined && free(next.mode); next = queue[0]) {
      queue.shift();
      next.start();
    }
  };
  const request = (
    _name: string,
    o: { mode: Mode; ifAvailable?: boolean },
    work: (lock: object | null) => Promise<unknown>,
  ) =>
    new Promise((resolve, reject) => {
      if (o.ifAvailable === true && (queue.length > 0 || !free(o.mode))) {
        work(null).then(resolve, reject);
        return;
      }
      const start = () => {
        const mine = { mode: o.mode };
        held.add(mine);
        void work({})
          .then(resolve, reject)
          .finally(() => {
            held.delete(mine);
            pump();
          });
      };
      queue.push({ mode: o.mode, start });
      pump();
    });
  return { request } as unknown as Pick<LockManager, 'request'>;
}

describe('checkOnStartup', () => {
  const alone = () => Promise.resolve('alone');
  const shared = () => Promise.resolve('shared');

  it('runs the full check in the only tab, and not in a second one', async () => {
    const locks = lockManager();
    expect(await checkOnStartup(locks, alone, shared)).toBe('alone');
    expect(await checkOnStartup(locks, alone, shared)).toBe('shared');
    expect(await checkOnStartup(locks, alone, shared)).toBe('shared');
  });

  it('a tab opened while the first is still checking does not run the full check', async () => {
    const locks = lockManager();
    let finish = (): void => undefined;
    const first = checkOnStartup(
      locks,
      () => new Promise<string>((r) => (finish = () => r('alone'))),
      shared,
    );
    expect(await checkOnStartup(locks, alone, shared)).toBe('shared');
    finish();
    expect(await first).toBe('alone');
    expect(await checkOnStartup(locks, alone, shared)).toBe('shared');
  });

  it('passes a failed check on', async () => {
    await expect(
      checkOnStartup(lockManager(), () => Promise.reject(new Error('no chain')), shared),
    ).rejects.toThrow('no chain');
  });
});
