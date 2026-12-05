import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { anchorLabel, paymentPlan, type SplitItem } from "../paymentPlan";

/** Read-only: the studio's split applied to the current total. Edited in Settings → Payments. */
export function PaymentPlanPreview({
  total,
  split,
  eventDates,
  today,
}: {
  total: number;
  split: SplitItem[];
  eventDates: (string | null | undefined)[];
  today: string;
}) {
  const plan = paymentPlan(total, split, eventDates, today);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment plan</CardTitle>
        <CardDescription>
          From your{" "}
          <Link href="/app/settings/payments" className="underline">
            payment split
          </Link>
          . Dates are fixed when the couple accepts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {plan.length === 0 ? (
          <p className="text-sm text-muted-foreground">No payment split set up yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {plan.map((p, i) => (
              <li key={i} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {p.name} <span className="font-normal text-muted-foreground">· {p.percent}%</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {anchorLabel(p.anchor, p.offsetDays)}
                    {p.anchor !== "on_booking" && p.dueDate && ` · ${formatDate(p.dueDate)}`}
                  </p>
                </div>
                <span className="shrink-0 tabular-nums">{formatMoney(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
