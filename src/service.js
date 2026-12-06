const WAKE_TIMEOUT_MS = 90_000;
const WAKE_POLL_INTERVAL_MS = 4_000;

export async function waitForService(
  checkHealth,
  { timeoutMs = WAKE_TIMEOUT_MS, pollIntervalMs = WAKE_POLL_INTERVAL_MS } = {},
) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const remainingMs = deadline - Date.now();
    try {
      if (await checkHealth(remainingMs)) return true;
    } catch {
      // The service may be unreachable while its host is starting.
    }

    const delayMs = Math.min(pollIntervalMs, deadline - Date.now());
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return false;
}
