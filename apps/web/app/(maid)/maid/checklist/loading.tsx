import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MaidLoadingRegion } from '../_components/maid-loading-region';

export default function MaidChecklistLoading() {
  return (
    <MaidLoadingRegion>
      <div className="space-y-2">
        <Skeleton className="h-11 w-24 rounded-md" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-48" />
      </div>

      <div className="space-y-3">
        {[0, 1, 2].map((idx) => (
          <Card key={idx} className="space-y-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-5 flex-1" />
            </div>
            <Skeleton className="ml-9 h-11 w-32 rounded-md" />
          </Card>
        ))}
      </div>

      <Card className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-12 w-full rounded-md" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-12 rounded-md" />
          <Skeleton className="h-12 rounded-md" />
          <Skeleton className="h-12 rounded-md" />
        </div>
      </Card>

      <Skeleton className="h-[52px] w-full rounded-md" />
    </MaidLoadingRegion>
  );
}
