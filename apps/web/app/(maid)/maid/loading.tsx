import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function MaidLoading() {
  return (
    <div className="mx-auto max-w-lg space-y-4" role="status" aria-label="กำลังโหลดข้อมูล…">
      {/* Top Status Card Skeleton */}
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-7 w-52" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="size-11 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-4 w-3/4" />
      </Card>

      {/* Primary Check-In / Check-Out Action Bar Skeleton */}
      <Skeleton className="h-[56px] w-full rounded-lg" />

      {/* 2x2 Menu Card Grid Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <Card key={idx} className="flex min-h-[132px] flex-col items-center justify-center gap-3">
            <Skeleton className="size-11 rounded-lg" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-16" />
          </Card>
        ))}
      </div>
    </div>
  );
}
