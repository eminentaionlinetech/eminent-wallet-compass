/**
 * Integration point for a licensed biometric KYC SDK (face liveness). Live mode calls
 * `getLivenessSdk()`; while it returns null the app records "Provider connection required".
 *
 * To connect a vendor: load its web SDK here, start a session that renders into `container`,
 * and return the vendor's session ID. The server must then confirm the result with the vendor
 * using a secret key — never trust a pass/fail sent from the browser.
 */
export type LivenessSdkSession = { sessionId: string };

export interface LivenessSdk {
  readonly name: string;
  start(container: HTMLElement): Promise<LivenessSdkSession>;
}

export function getLivenessSdk(): LivenessSdk | null {
  return null;
}
