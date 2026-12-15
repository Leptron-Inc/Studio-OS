import type { Metadata } from "next";
import Link from "next/link";
import { Download, HandCoins, Receipt, Scale, TriangleAlert, Wallet } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { NumberedPagination } from "@/components/app/NumberedPagination";
import { TabNav } from "@/components/app/TabNav";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatTile } from "@/components/app/StatTile";
import { ByProjectTable } from "@/features/finances/components/ByProjectTable";
import { CompanyExpensesPanel } from "@/features/finances/components/CompanyExpensesPanel";
import { PeriodBar } from "@/features/finances/components/PeriodBar";
import { RingChart } from "@/features/finances/components/RingChart";
import { TransactionsTable } from "@/features/finances/components/TransactionsTable";
import { loadByProject, loadCompanyExpenses, loadSummary, loadTransactions, PAGE_SIZE } from "@/features/finances/queries";
import { parseCustom, parseRange } from "@/features/finances/ranges";
import { financeHref, parseTab, TAB_LABELS, TABS } from "@/features/finances/url";
import { CATEGORY_LABELS } from "@/features/projects/money/schemas";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Finances" };

export default async function FinancesPage({ searchParams }: PageProps<"/app/finances">) {
  const sp = await searchParams;
  const tab = parseTab(sp.tab);
  const custom = parseCustom(sp.from, sp.to);
  // "custom" without a valid pair of dates shows the date form and the numbers for this month
  const range = parseRange(sp.range);
  const pageRaw = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page);
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const filter = { range, custom };
  const today = todayIST();

  const summary = await loadSummary(filter);
  const pageParams: Record<string, string> = {};
  if (tab !== "projects") pageParams.tab = tab;
  if (range !== "month") pageParams.range = range;
  if (range === "custom" && custom) Object.assign(pageParams, { from: custom.from, to: custom.to });

  const [projects, company, tx] = await Promise.all([
    tab === "projects" ? loadByProject(filter) : null,
    tab === "company" ? loadCompanyExpenses(filter, page) : null,
    tab === "transactions" ? loadTransactions(filter, page) : null,
  ]);

  return (
    <>
      <PageHeader
        title="Finances"
        description={summary.bounds.label}
        actions={
          <Link href={financeHref("/app/finances/export", { tab, range, custom })} prefetch={false} className={cn(buttonVariants({ variant: "outline" }))} data-testid="export-csv">
            <Download />
            Export CSV
          </Link>
        }
      />
      <div className="mb-4">
        <PeriodBar tab={tab} range={range} custom={custom} today={today} />
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6 xl:grid-cols-5">
          <StatTile className="md:col-span-2 xl:col-span-1" icon={Wallet} label="Received" value={formatMoney(summary.received)} />
          <StatTile className="md:col-span-2 xl:col-span-1" icon={HandCoins} label="Balance due" value={formatMoney(summary.balanceDue)} />
          <StatTile className="md:col-span-2 xl:col-span-1" icon={TriangleAlert} label="Overdue" value={formatMoney(summary.overdue)} />
          <StatTile className="md:col-span-3 xl:col-span-1" icon={Receipt} label="Expenses" value={formatMoney(summary.expenses)} />
          <StatTile className="col-span-2 md:col-span-3 xl:col-span-1" icon={Scale} label="Net (cash)" value={formatMoney(summary.net)} />
        </div>
        <p className="max-w-prose px-1 text-xs text-muted-foreground">
          Net = received − expenses (project and company) − crew payouts marked paid, for the period. Balance due and overdue are as of today, for active projects.
          A project&apos;s own Profit card covers that project&apos;s whole life, so it will differ.
        </p>
        <div className="flex flex-col gap-3 xl:grid xl:grid-cols-[22rem_minmax(0,1fr)] xl:items-start">
          <Card>
            <CardContent className="gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-muted-foreground">Expenses by category</span>
                <span className="text-2xl font-medium tracking-tight tabular-nums">{formatMoney(summary.expenses)}</span>
              </div>
              <RingChart
                segments={summary.ring}
                total={summary.expenses}
                labelFor={(k) => (k === "everything_else" ? "Everything else" : (CATEGORY_LABELS[k] ?? k))}
                emptyText="No expenses in this period."
              />
            </CardContent>
          </Card>
          <div className="min-w-0">
            <TabNav
              className="mb-3"
              items={TABS.map((t) => ({ label: TAB_LABELS[t], href: financeHref("/app/finances", { tab: t, range, custom }), active: t === tab }))}
            />
            <div className="table-card">
              <div className="flex flex-col">
                {projects && <ByProjectTable rows={projects} />}
                {company && (
                  <>
                    <p className="px-3 py-3 text-sm text-muted-foreground sm:px-4">
                      {company.count} {company.count === 1 ? "expense" : "expenses"} · {formatMoney(company.total)} in this period
                    </p>
                    <CompanyExpensesPanel rows={company.rows} today={today} />
                    <div className="px-3 py-3 sm:px-4"><NumberedPagination basePath="/app/finances" page={page} total={company.count} pageSize={PAGE_SIZE} params={pageParams} /></div>
                  </>
                )}
                {tx && (
                  <>
                    <p className="px-3 py-3 text-sm text-muted-foreground sm:px-4">{tx.count} {tx.count === 1 ? "transaction" : "transactions"}</p>
                    <TransactionsTable rows={tx.rows} />
                    <div className="px-3 py-3 sm:px-4"><NumberedPagination basePath="/app/finances" page={page} total={tx.count} pageSize={PAGE_SIZE} params={pageParams} /></div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
