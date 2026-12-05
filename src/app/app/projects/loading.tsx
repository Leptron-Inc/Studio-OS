import { Skeleton } from "@/components/ui/skeleton";
import { ProjectsListSkeleton } from "@/features/projects/components/ProjectsListSkeleton";

export default function Loading() {
  return (
    <>
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="mb-4 h-11 w-64" />
      <Skeleton className="mb-4 h-11 w-full sm:w-80" />
      <ProjectsListSkeleton />
    </>
  );
}
