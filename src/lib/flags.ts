/**
 * Feature flags read from server env. Anything not exactly "1" is off, so a missing or mistyped
 * value means off. Server-only values: never prefix with NEXT_PUBLIC_.
 */
export function aiIntakeEnabled(): boolean {
  return process.env.AI_INTAKE_ENABLED === "1";
}
