/** Thrown when a request body is longer than the cap. */
export class BodyTooLarge extends Error {
  constructor() {
    super("body too large");
  }
}

/**
 * Reads a request body, but never more than `max` bytes: it counts as the chunks arrive and cancels the stream the moment the
 * count passes the cap, so a body with no (or a lying) Content-Length cannot make the server buffer it all. No imports.
 */
export async function readBodyCapped(request: { body: ReadableStream<Uint8Array> | null }, max: number): Promise<Uint8Array> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}
