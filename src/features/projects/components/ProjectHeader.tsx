import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { formatDate } from "@/lib/dates";
import { projectTypeLabel } from "../constants";
import type { ProjectData } from "../queries";
import { firstEventDate } from "../status";
import { ProjectActionsMenu } from "./ProjectActionsMenu";

export function ProjectHeader({ data }: { data: ProjectData }) {
  const { project, finance, money } = data;
  const first = firstEventDate(project.events ?? []);
  return (
    <div className="mb-4 flex flex-col gap-3">
      <Link href="/app/projects" className="-ml-1 inline-flex min-h-9 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Projects
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{project.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={project.status} />
            {project.is_demo && <DemoBadge />}
            <span>{projectTypeLabel(project.type)}</span>
            {first && <span>· {formatDate(first)}</span>}
          </div>
        </div>
        {money && finance && (
          <ProjectActionsMenu
            projectId={project.id}
            name={project.name}
            status={project.status}
            fromQuote={!!project.quote_id}
            moneyReceived={finance.payments.some((p) => p.paid_amount > 0)}
            edit={{ name: project.name, type: project.type, total_amount: finance.total }}
          />
        )}
      </div>
    </div>
  );
}
