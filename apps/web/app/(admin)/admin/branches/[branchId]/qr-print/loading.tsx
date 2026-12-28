import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoadingRegion } from '../../../_components/admin-loading-region';

export default function QrPrintLoading() {
  return (
    <AdminLoadingRegion>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-11 w-28 rounded-md" />
          <Skeleton className="h-11 w-32 rounded-md" />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="flex flex-col items-center gap-4 py-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="size-44 rounded-md" />
            <Skeleton className="h-4 w-40" />
          </Card>
        ))}
      </div>
    </AdminLoadingRegion>
  );
}
