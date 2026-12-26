import { Skeleton } from '@/components/ui/skeleton';

/** Placeholder shaped like a result while the AI is working. */
export function ResultSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-3" role="status">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  );
}