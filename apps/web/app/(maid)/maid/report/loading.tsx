import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MaidLoadingRegion } from '../_components/maid-loading-region';

export default function MaidReportLoading() {
  return (
    <MaidLoadingRegion>
      <div className="space-y-2">
        <Skeleton className="h-11 w-24 rounded-md" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-52" />
      </div>

      <Card className="space-y-3">
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-16 rounded-md" />
          <Skeleton className="h-16 rounded-md" />
        </div>
      </Card>

      <Card className="space-y-4">
        <Skeleton className="h-5 w-44" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-11 w-36 rounded-full" />
          <Skeleton className="h-11 w-28 rounded-full" />
          <Skeleton className="h-11 w-32 rounded-full" />
        </div>
        <Skeleton className="h-12 w-full rounded-md" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Skeleton className="h-11 rounded-md" />
          <Skeleton className="h-11 rounded-md" />
          <Skeleton className="h-11 rounded-md" />
          <Skeleton className="h-11 rounded-md" />
        </div>
      </Card>

      <Skeleton className="h-[52px] w-full rounded-md" />
    </MaidLoadingRegion>
  );
}
