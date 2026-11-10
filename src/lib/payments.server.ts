/**
 * Test-mode sandbox payment provider. It only acknowledges requests; it never settles them, so
 * nothing in Test mode pretends money has moved.
 */

export const PROVIDER_TIMEOUT_MS = 5_000;

export class ProviderTimeoutError extends Error {
  constructor() {
    super("provider_timeout");
  }
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProviderTimeoutError()), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function sandboxSubmit(scenario: "normal" | "timeout"): Promise<{ reference: string }> {
  // A "timeout" scenario simply answers later than we are willing to wait.
  await sleep(scenario === "timeout" ? PROVIDER_TIMEOUT_MS + 1_500 : 600);
  const ref = crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
  return { reference: `SBX-${ref}` };
}
