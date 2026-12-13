"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { reorderFreelancers } from "../actions";
import { moveItem } from "../sort";

type Person = { id: string; name: string; role_title: string | null };

/** One crew role's freelancer bench: drag (desktop) or use the arrows; first = call first. */
function Bench({ role, people }: { role: { id: string; name: string }; people: Person[] }) {
  const router = useRouter();
  const [order, setOrder] = useState(people);
  const [seen, setSeen] = useState(people);
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [pending, start] = useTransition();

  // Server data changed (after a refresh): take it.
  if (people !== seen) {
    setSeen(people);
    setOrder(people);
  }

  function move(a: number, b: number) {
    const next = moveItem(order, a, b);
    if (next === order) return;
    setOrder(next);
    start(async () => {
      const res = await reorderFreelancers(role.id, next.map((p) => p.id));
      if (!res.ok) {
        toast.error(res.error);
        setOrder(people);
        return;
      }
      toast.success(`${role.name} order saved`);
      router.refresh();
    });
  }

  return (
    <section className="table-card self-start p-4">
      <h3 className="text-sm font-medium">{role.name}</h3>
      <ol className="mt-2 flex flex-col">
        {order.map((p, i) => (
          <li
            key={p.id}
            onDragOver={(e) => {
              if (from === null) return;
              e.preventDefault();
              setOver(i);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (from !== null) move(from, i);
              setFrom(null);
              setOver(null);
            }}
            className={cn(
              "flex items-center gap-2 rounded-lg border-b py-1.5 last:border-b-0",
              from === i && "opacity-50",
              over === i && from !== i && "bg-primary/5 ring-1 ring-primary/30",
            )}
          >
            <span
              draggable
              aria-hidden
              title="Drag to reorder"
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                setFrom(i);
              }}
              onDragEnd={() => {
                setFrom(null);
                setOver(null);
              }}
              className="hidden cursor-grab p-1 text-muted-foreground active:cursor-grabbing sm:block"
            >
              <GripVertical className="size-4" />
            </span>
            <span className="w-5 shrink-0 text-center text-xs font-medium text-muted-foreground tabular-nums">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-tight">{p.name}</p>
              {p.role_title && <p className="text-xs leading-tight text-muted-foreground">{p.role_title}</p>}
            </div>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move ${p.name} up`} disabled={pending || i === 0} onClick={() => move(i, i - 1)}>
              <ArrowUp />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Move ${p.name} down`} disabled={pending || i === order.length - 1} onClick={() => move(i, i + 1)}>
              <ArrowDown />
            </Button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Freelancer priority per crew role. Crew dropdowns list freelancers in this order. */
export function FreelancerPriorityList({ benches }: { benches: { role: { id: string; name: string }; members: Person[] }[] }) {
  if (benches.length === 0) return null;
  return (
    <div className="mt-10">
      <h2 className="text-lg font-semibold tracking-tight">Freelancer priority</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Who to call first for each crew role. The crew dropdown on a project lists freelancers in this order.
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-2">
        {benches.map((b) => (
          <Bench key={b.role.id} role={b.role} people={b.members} />
        ))}
      </div>
    </div>
  );
}
