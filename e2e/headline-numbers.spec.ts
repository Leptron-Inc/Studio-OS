import { expect, test } from "@playwright/test";

/**
 * Doto headline numbers: 0, 5, 590 and 1555300 all have the same ink height. Measures real pixels with the real font loaded
 * (document.fonts.ready). When the studio has dashboard data, the four KPI numbers must also sit in the same 44px row.
 * Reads the local app only.
 */
test("Doto: 0, 5, 590 and 1555300 have the same ink height", async ({ page }) => {
  await page.goto("/app");
  const ink = await page.evaluate(async () => {
    await document.fonts.ready;
    const probe = document.createElement("span");
    probe.className = "font-dot";
    probe.style.cssText = "font-size:2.75rem;font-weight:900;position:absolute;opacity:0";
    probe.textContent = "0";
    document.body.appendChild(probe);
    const fam = getComputedStyle(probe).fontFamily;
    await document.fonts.load(`900 44px ${fam}`, "0123456789");
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.font = `900 44px ${fam}`;
    const out: Record<string, number> = { loaded: document.fonts.check(`900 44px ${fam}`) ? 1 : 0 };
    for (const t of ["0", "5", "590", "1555300"]) {
      const m = ctx.measureText(t);
      out[t] = Math.round(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    }
    probe.remove();
    return out;
  });
  expect(ink.loaded, "Doto must be loaded").toBe(1);
  const heights = [ink["0"], ink["5"], ink["590"], ink["1555300"]];
  expect(Math.min(...heights), JSON.stringify(ink)).toBeGreaterThan(20);
  expect(Math.max(...heights) - Math.min(...heights), JSON.stringify(ink)).toBeLessThanOrEqual(1);
});

test("the four KPI numbers share one 44px row and size (when the dashboard has data)", async ({ page }) => {
  await page.goto("/app");
  const rows = await page.locator("section[aria-label] .font-dot").evaluateAll((els) =>
    els.map((e) => ({ size: getComputedStyle(e).fontSize, rowH: Math.round((e.closest(".h-11") ?? e).getBoundingClientRect().height) })),
  );
  test.skip(rows.length === 0, "this studio has no dashboard data");
  expect(rows.length).toBe(4);
  for (const r of rows) {
    expect(r.size).toBe("44px");
    expect(r.rowH).toBe(44);
  }
});
