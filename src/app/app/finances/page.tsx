import type { Metadata } from "next";
import { HandCoins, Receipt, Scale, TriangleAlert, Wallet } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { NumberedPagination } from "@/components/app/NumberedPagination";
import { SegmentedLinks } from "@/components/app/SegmentedLinks";
import { Card, CardContent } from "@/components/ui/card";
import { StatTile } from "@/components/app/StatTile";
import { ReceiptsTable } from "@/features/finances/components/ReceiptsTable";
import { RingChart } from "@/features/finances/components/RingChart";
import { loadFinances, PAGE_SIZE } from "@/features/finances/queries";
import { parseRange, RANGE_LABELS, RANGES } from "@/features/finances/ranges";
import { CATEGORY_LABELS } from "@/features/projects/money/schemas";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Finances" };

export default async function FinancesPage({ searchParams }: PageProps<"/app/finances">) {
  const sp = await searchParams;
  const range = parseRange(sp.range);
  const pageRaw = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page);
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const d = await loadFinances(range, page);
  const spend = d.expenses;

  return (
    <>
      <PageHeader title="Finances" description={d.bounds.label} />
      <div className="mb-3">
        <SegmentedLinks
          label="Period"
          items={RANGES.map((r) => ({ label: r === "fy" ? "This FY" : RANGE_LABELS[r], href: r === "month" ? "/app/finances" : `/app/finances?range=${r}`, active: r === range }))}
        />
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatTile icon={Wallet} label="Received" value={formatMoney(d.received)} />
          <StatTile icon={HandCoins} label="Balance due" value={formatMoney(d.balanceDue)} />
          <StatTile icon={TriangleAlert} label="Overdue" value={formatMoney(d.overdue)} />
          <StatTile icon={Receipt} label="Expenses" value={formatMoney(d.expenses)} />
          <StatTile icon={Scale} label="Net (cash)" value={formatMoney(d.net)} />
        </div>
        <p className="px-1 text-xs text-muted-foreground">
          Net = received − expenses − crew payouts marked paid, for the period. Balance due and overdue are as of today, for active projects.
        </p>
        <Card>
          <CardContent className="gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-muted-foreground">Expenses by category</span>
              <span className="text-2xl font-medium tracking-tight tabular-nums">{formatMoney(spend)}</span>
            </div>
            <RingChart
              segments={d.ring}
              total={spend}
              labelFor={(k) => (k === "everything_else" ? "Everything else" : (CATEGORY_LABELS[k] ?? k))}
              emptyText="No expenses in this period."
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-muted-foreground">Money received</span>
              <span className="text-sm">{d.receiptCount} {d.receiptCount === 1 ? "transaction" : "transactions"}</span>
            </div>
            <ReceiptsTable rows={d.receipts} />
            <NumberedPagination basePath="/app/finances" page={d.page} total={d.receiptCount} pageSize={PAGE_SIZE} params={range === "month" ? {} : { range }} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
