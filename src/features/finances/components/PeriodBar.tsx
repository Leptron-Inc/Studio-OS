import { SegmentedLinks } from "@/components/app/SegmentedLinks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RANGES, RANGE_LABELS, type CustomRange, type FinanceRange } from "../ranges";
import { financeHref, type FinanceTab } from "../url";

/** Period links (this month … all time) and, for Custom, two date fields in a plain GET form (no JavaScript needed). */
export function PeriodBar({ tab, range, custom, today }: { tab: FinanceTab; range: FinanceRange; custom: CustomRange | null; today: string }) {
  return (
    <div className="flex flex-col gap-2">
      <SegmentedLinks
        label="Period"
        items={RANGES.map((r) => ({
          label: RANGE_LABELS[r],
          href: financeHref("/app/finances", { tab, range: r, custom: r === "custom" ? custom : null }),
          active: r === range,
        }))}
      />
      {range === "custom" && (
        <form action="/app/finances" method="get" className="flex flex-wrap items-end gap-2" aria-label="Custom period">
          <input type="hidden" name="range" value="custom" />
          {tab !== "projects" && <input type="hidden" name="tab" value={tab} />}
          <label className="flex flex-col gap-1 text-sm font-medium text-muted-foreground">
            From
            <Input type="date" name="from" required defaultValue={custom?.from ?? today.slice(0, 8) + "01"} className="w-40" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-muted-foreground">
            To
            <Input type="date" name="to" required defaultValue={custom?.to ?? today} className="w-40" />
          </label>
          <Button type="submit">Apply</Button>
        </form>
      )}
    </div>
  );
}
