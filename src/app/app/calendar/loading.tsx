import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div>
      <Skeleton className="mb-6 h-8 w-40" />
      <Skeleton className="mb-4 h-10 w-full" />
      <Skeleton className="h-[26rem] w-full rounded-xl" />
    </div>
  );
}
