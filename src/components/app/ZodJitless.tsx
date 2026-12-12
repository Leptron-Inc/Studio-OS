"use client";

import { z } from "zod";

// zod probes `new Function("")` once to decide whether it may compile faster parsers. Under a Content-Security-Policy without
// 'unsafe-eval' the probe is caught but still reported as a violation. Turning the compiler off in the browser removes the
// probe and the report; parsing results are identical (only speed differs, and our forms are tiny).
z.config({ jitless: true });

export function ZodJitless() {
  return null;
}
