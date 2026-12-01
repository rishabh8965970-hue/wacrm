const SWEEP_INTERVAL_MS = 5 * 60_000;
const INITIAL_DELAY_MS = 60_000;

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const g = globalThis as typeof globalThis & {
    __chatstackFollowupTimerStarted?: boolean;
  };
  if (g.__chatstackFollowupTimerStarted) return;
  g.__chatstackFollowupTimerStarted = true;

  const runSafe = async () => {
    try {
      const { runFollowupSweep } = await import('@/lib/whatsapp/followup');
      const res = await runFollowupSweep();
      if (res.sent > 0 || res.failed > 0) {
        console.info(
          `[followup-scheduler] swept=${res.accountsScanned} eligible=${res.eligibleFound} sent=${res.sent} failed=${res.failed}`,
        );
      }
    } catch (err) {
      console.error(
        '[followup-scheduler] sweep error:',
        err instanceof Error ? err.message : err,
      );
    }
  };

  setTimeout(() => {
    void runSafe();
    const timer = setInterval(() => {
      void runSafe();
    }, SWEEP_INTERVAL_MS);
    timer.unref?.();
  }, INITIAL_DELAY_MS).unref?.();
}
