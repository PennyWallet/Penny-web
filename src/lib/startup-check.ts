/**
 * The startup check fails every payment that was never signed, which is right after a crash but wrong while
 * another tab is still making that payment. Each open tab holds a shared lock, so the check runs only when this
 * is the only tab. The browser drops a closed or crashed tab's lock by itself.
 *
 * Roadmap: R9.54 · Design: FLOW.md §4.2
 */
const LOCK = 'penny-open-tab';

/** Runs `whenAlone` if no other tab is open, otherwise `whenShared`. Call once per page load. */
export async function checkOnStartup<T>(
  locks: Pick<LockManager, 'request'>,
  whenAlone: () => Promise<T>,
  whenShared: () => Promise<T>,
): Promise<T> {
  // Held until the page goes away. Queued while we still hold the exclusive lock, so no tab slips in between.
  const stayOpen = () =>
    void locks.request(LOCK, { mode: 'shared' }, () => new Promise<never>(() => undefined));
  return locks.request(LOCK, { mode: 'exclusive', ifAvailable: true }, async (lock) => {
    stayOpen();
    return lock === null ? whenShared() : whenAlone();
  }) as Promise<T>;
}
