/**
 * Reloads the week pages realtime updates marked stale, one request at a time. A page
 * marked again while it reloads is reloaded once more afterwards, so a burst of updates
 * costs at most two reloads per page rather than one per update.
 */
export function createStalePageQueue(reload: (date: string) => Promise<void>) {
  const stale = new Set<string>();
  let running = false;

  async function run() {
    if (running) return;
    running = true;
    try {
      while (stale.size) {
        const [date] = stale;
        stale.delete(date);
        // A failed reload leaves the page as it was; the next update retries it.
        await reload(date).catch(() => undefined);
      }
    } finally {
      running = false;
    }
  }

  return {
    /** Queues the page requested back from `date` for a reload. */
    mark(date: string) {
      stale.add(date);
      void run();
    },
    /** Drops the queued pages, for when a new query replaces them. */
    clear() {
      stale.clear();
    },
  };
}
