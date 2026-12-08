/** Small grey pill on any list row or header that belongs to the demo wedding. */
export function DemoBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-pill bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground ${className}`} title="Sample data from Load demo wedding">
      Demo
    </span>
  );
}
