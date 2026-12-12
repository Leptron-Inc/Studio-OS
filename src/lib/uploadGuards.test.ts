import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isSameOriginPost } from "./sameOrigin.ts";
import { BodyTooLarge, readBodyCapped } from "./cappedBody.ts";

const h = (o: object) => new Headers(o as Record<string, string>);

describe("isSameOriginPost", () => {
  it("needs Sec-Fetch-Site same-origin and an Origin that is this host", () => {
    assert.ok(isSameOriginPost(h({ "sec-fetch-site": "same-origin", origin: "https://sos.leptron.in", host: "sos.leptron.in" })));
    assert.ok(isSameOriginPost(h({ "sec-fetch-site": "same-origin", origin: "http://localhost:3200", host: "localhost:3200" })));
  });
  it("refuses everything else", () => {
    for (const bad of [
      {}, // no headers at all (a script)
      { origin: "https://sos.leptron.in", host: "sos.leptron.in" }, // no Sec-Fetch-Site
      { "sec-fetch-site": "same-origin", host: "sos.leptron.in" }, // no Origin
      { "sec-fetch-site": "same-origin", origin: "https://sos.leptron.in" }, // no host
      { "sec-fetch-site": "cross-site", origin: "https://sos.leptron.in", host: "sos.leptron.in" },
      { "sec-fetch-site": "same-site", origin: "https://sos.leptron.in", host: "sos.leptron.in" },
      { "sec-fetch-site": "none", origin: "https://sos.leptron.in", host: "sos.leptron.in" },
      { "sec-fetch-site": "same-origin", origin: "https://evil.example", host: "sos.leptron.in" },
      { "sec-fetch-site": "same-origin", origin: "https://sos.leptron.in.evil.example", host: "sos.leptron.in" },
      { "sec-fetch-site": "same-origin", origin: "null", host: "sos.leptron.in" },
      { "sec-fetch-site": "same-origin", origin: "not a url", host: "sos.leptron.in" },
    ]) assert.ok(!isSameOriginPost(h(bad)), JSON.stringify(bad));
  });
});

const stream = (chunks: number[], onCancel?: () => void) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const n of chunks) c.enqueue(new Uint8Array(n).fill(7));
      c.close();
    },
    cancel: onCancel,
  });

describe("readBodyCapped", () => {
  it("returns the whole body at or under the cap", async () => {
    const out = await readBodyCapped({ body: stream([10, 20, 30]) }, 60);
    assert.equal(out.byteLength, 60);
    assert.equal((await readBodyCapped({ body: null }, 10)).byteLength, 0);
  });
  it("throws BodyTooLarge as soon as the count passes the cap, and cancels the stream", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        c.enqueue(new Uint8Array(40)); // never ends: only the cap can stop it
      },
      cancel() {
        cancelled = true;
      },
    });
    await assert.rejects(() => readBodyCapped({ body }, 100), BodyTooLarge);
    assert.ok(cancelled);
  });
});
