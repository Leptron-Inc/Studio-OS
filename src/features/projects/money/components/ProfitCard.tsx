import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/app/Money";
import { cn } from "@/lib/utils";
import type { FinanceSummary } from "../queries";

/**
 * Real profit for this wedding, straight from v_project_finance:
 * received - expenses - ALL crew payouts (paid or not). "Paid out so far" is shown separately.
 */
export function ProfitCard({ finance }: { finance: FinanceSummary }) {
  const loss = finance.profit < 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profit on this wedding</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className={cn("text-3xl font-semibold tabular-nums", loss ? "text-status-red-fg" : "text-primary")}>
            <Money value={finance.profit} />
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Received − expenses − crew payouts</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
          <Stat label="Received" value={finance.received} />
          <Stat label="Expenses" value={finance.expenses} />
          <Stat label="Crew payouts" value={finance.crew_payouts} />
          <Stat label="Paid out so far" value={finance.paid_out} muted />
        </dl>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-medium", muted && "text-muted-foreground")}>
        <Money value={value} />
      </dd>
    </div>
  );
}
