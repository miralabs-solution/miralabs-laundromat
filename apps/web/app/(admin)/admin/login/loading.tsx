import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminLoadingRegion } from '../_components/admin-loading-region';

export default function AdminLoginLoading() {
  return (
    <AdminLoadingRegion className="mx-auto max-w-md space-y-4 py-6">
      <Skeleton className="h-6 w-28" />
      <Card className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-[52px] w-full rounded-md" />
      </Card>
    </AdminLoadingRegion>
  );
}
