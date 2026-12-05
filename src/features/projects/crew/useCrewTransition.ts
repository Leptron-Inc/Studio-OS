"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/**
 * Pending state for a crew action AND the page refresh that follows it.
 * Actions already call revalidatePath; the explicit router.refresh() is a second guarantee.
 * It runs in its own transition because updates after an `await` leave the first one,
 * so `pending` stays true until the new page has actually arrived.
 */
export function useCrewTransition() {
  const router = useRouter();
  const [acting, startAct] = useTransition();
  const [refreshing, startRefresh] = useTransition();
  const refresh = () => startRefresh(() => router.refresh());
  const run = (fn: () => Promise<void>) =>
    startAct(async () => {
      await fn();
      refresh();
    });
  return { pending: acting || refreshing, run, refresh };
}
