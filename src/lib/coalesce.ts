/** Runs one task at a time. Calls made while it is running become a single follow-up run. */
export function coalesce(task: () => Promise<void>): () => void {
  let running = false, again = false;
  return function run() {
    if (running) { again = true; return; }
    running = true;
    void task().catch(() => {}).finally(() => {
      running = false;
      if (!again) return;
      again = false;
      run();
    });
  };
}
