import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MaidLoadingRegion } from './_components/maid-loading-region';

export default function MaidLoading() {
  return (
    <MaidLoadingRegion>
      {/* Top Status Card Skeleton */}
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-7 w-52" />
          </div>
          <Skeleton className="size-11 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-4 w-44" />
        </div>
      </Card>

      {/* Primary Check-In / Check-Out Action Bar Skeleton */}
      <Skeleton className="h-[52px] w-full rounded-md" />

      {/* 2-Card Menu Grid Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[0, 1].map((idx) => (
          <Card
            key={idx}
            className="flex min-h-[140px] flex-col items-center justify-start gap-2.5 pt-5 pb-4"
          >
            <Skeleton className="size-12 rounded-lg" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-16" />
          </Card>
        ))}
      </div>
    </MaidLoadingRegion>
  );
}
