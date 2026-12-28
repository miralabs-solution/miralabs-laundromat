import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoadingRegion } from '../_components/admin-loading-region';

export default function FinanceLoading() {
  return (
    <AdminLoadingRegion>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="size-11 rounded-md" />
          <Skeleton className="h-12 w-44 rounded-md" />
          <Skeleton className="h-12 w-20 rounded-md" />
          <Skeleton className="size-11 rounded-md" />
          <Skeleton className="h-12 w-36 rounded-md" />
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-36" />
          </Card>
        ))}
      </section>

      <div className="flex flex-wrap gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-11 w-28 rounded-full" />
        ))}
      </div>

      <Card className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <div className="flex flex-1 items-center gap-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>
      </Card>
    </AdminLoadingRegion>
  );
}
