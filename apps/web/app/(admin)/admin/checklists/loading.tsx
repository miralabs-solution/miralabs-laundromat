import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoadingRegion } from '../_components/admin-loading-region';

export default function ChecklistsLoading() {
  return (
    <AdminLoadingRegion>
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>

      <Card className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-12 w-full rounded-md sm:col-span-2" />
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-12 w-full rounded-md" />
        </div>
      </Card>

      <Card className="space-y-3">
        <Skeleton className="h-6 w-44" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between py-3">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-3.5 w-32" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-11 w-24 rounded-md" />
              <Skeleton className="h-11 w-20 rounded-md" />
            </div>
          </div>
        ))}
      </Card>
    </AdminLoadingRegion>
  );
}
