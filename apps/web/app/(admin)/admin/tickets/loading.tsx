import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoadingRegion } from '../_components/admin-loading-region';

export default function TicketsLoading() {
  return (
    <AdminLoadingRegion>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-72" />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-11 w-28 rounded-full" />
          ))}
        </div>
        <Skeleton className="h-12 w-56 rounded-md" />
      </div>

      {[0, 1, 2].map((i) => (
        <Card key={i} className="space-y-3">
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-28 rounded-md" />
          </div>
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <div className="flex items-center justify-between pt-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-36 rounded-md" />
          </div>
        </Card>
      ))}
    </AdminLoadingRegion>
  );
}
