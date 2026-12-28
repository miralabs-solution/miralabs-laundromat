'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/client';

const ALL_VALUE = '__all__';

export function AssetFilters({
  branchId,
  category,
  status,
}: {
  branchId?: string;
  category?: string;
  status?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();

  const hasFilters = Boolean(category || status);

  const navigate = (next: { category?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (branchId) params.set('branchId', branchId);
    if (next.category) params.set('category', next.category);
    if (next.status) params.set('status', next.status);
    const query = params.toString();
    router.push(query ? `/admin/assets?${query}` : '/admin/assets');
  };

  const setParam = (key: 'category' | 'status', value: string) => {
    const resolved = value === ALL_VALUE ? undefined : value;
    navigate({ category, status, [key]: resolved });
  };

  const clearFilters = () => navigate({});

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={category || ALL_VALUE}
        onValueChange={(value) => setParam('category', value)}
      >
        <SelectTrigger
          id="asset-filter-category"
          aria-label={t.assets.category}
          className="w-full sm:w-auto sm:min-w-44"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t.assets.filterAllCategories}</SelectItem>
          <SelectItem value="washer">{t.assets.categories.washer}</SelectItem>
          <SelectItem value="dryer">{t.assets.categories.dryer}</SelectItem>
          <SelectItem value="coin_changer">{t.assets.categories.coin_changer}</SelectItem>
          <SelectItem value="vending">{t.assets.categories.vending}</SelectItem>
          <SelectItem value="cctv">{t.assets.categories.cctv}</SelectItem>
          <SelectItem value="other">{t.assets.categories.other}</SelectItem>
        </SelectContent>
      </Select>

      <Select value={status || ALL_VALUE} onValueChange={(value) => setParam('status', value)}>
        <SelectTrigger
          id="asset-filter-status"
          aria-label={t.common.status}
          className="w-full sm:w-auto sm:min-w-40"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t.assets.filterAllStatuses}</SelectItem>
          <SelectItem value="active">{t.assets.statuses.active}</SelectItem>
          <SelectItem value="maintenance">{t.assets.statuses.under_repair}</SelectItem>
          <SelectItem value="retired">{t.assets.statuses.retired}</SelectItem>
        </SelectContent>
      </Select>

      {hasFilters && (
        <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
          <X className="size-4" strokeWidth={2} aria-hidden />
          {t.assets.clearFilters}
        </Button>
      )}
    </div>
  );
}
