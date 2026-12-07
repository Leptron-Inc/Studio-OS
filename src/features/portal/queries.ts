import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { rateLimitKey } from "@/features/enquiry-form/clientKey";
import { rpcGetPortal } from "@/lib/supabase/portalRpc";
import { PORTAL_TOKEN, portalSchema, type PortalLookup } from "./schemas";

/**
 * The portal behind /p/[token], via get_portal() (server-only; see portalRpc.ts). Unknown,
 * malformed, rotated, disabled and cancelled links are all the same "missing". Cached per request so
 * metadata and page count as one visit.
 */
export const getPortal = cache(async (token: string): Promise<PortalLookup> => {
  // Not even shaped like a token: same answer, no database call (and nothing to guess against)
  if (!PORTAL_TOKEN.test(token)) return { kind: "missing" };
  const { data, error } = await rpcGetPortal(token, rateLimitKey(await headers()));
  if (error) throw new Error(`get_portal failed: ${error}`);
  if (!data) return { kind: "missing" };
  if (typeof data === "object" && !Array.isArray(data) && (data as { rate_limited?: unknown }).rate_limited === true) return { kind: "limited" };
  const parsed = portalSchema.safeParse(data);
  if (!parsed.success) throw new Error(`get_portal returned an unexpected shape: ${parsed.error.message}`);
  return { kind: "ok", data: parsed.data };
});
