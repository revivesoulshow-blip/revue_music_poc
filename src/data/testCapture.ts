// Evidence for RSM's controlled production test (their messages of 29-30
// December 2026): what the server answered about membership, audio and stream
// recording. Development builds only, and only to the device log. Links,
// tokens, passwords and email addresses are never written.

const SENSITIVE = /token|secret|password|authorization|email|url|signature/i;

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value === 'string')
    return /https?:\/\/|\S+@\S+\.\S+|^eyJ/.test(value) ? '[removed]' : value;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SENSITIVE.test(key) ? '[removed]' : redact(item),
    ]),
  );
}

export function captureResponse(
  call: string,
  response: unknown,
  trackId?: string,
) {
  if (!__DEV__) return;
  console.log(
    `[RSM-TEST] ${JSON.stringify({
      at: new Date().toISOString(),
      call,
      trackId,
      response: redact(response),
    })}`,
  );
}
