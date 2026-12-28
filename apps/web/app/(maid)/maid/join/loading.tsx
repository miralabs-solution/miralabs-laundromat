import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MaidLoadingRegion } from '../_components/maid-loading-region';

export default function MaidJoinLoading() {
  return (
    <MaidLoadingRegion className="mx-auto max-w-md space-y-4">
      <Skeleton className="h-11 w-32 rounded-md" />
      <Card className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-64" />
        <div className="space-y-3 pt-2">
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-[52px] w-full rounded-md" />
        </div>
      </Card>
    </MaidLoadingRegion>
  );
}
