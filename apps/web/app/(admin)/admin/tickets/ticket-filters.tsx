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

export function TicketSeverityFilter({
  status,
  severity,
}: {
  status?: string;
  severity?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();

  const navigate = (nextSeverity?: string) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (nextSeverity) params.set('severity', nextSeverity);
    const query = params.toString();
    router.push(query ? `/admin/tickets?${query}` : '/admin/tickets');
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={severity || ALL_VALUE}
        onValueChange={(value) => navigate(value === ALL_VALUE ? undefined : value)}
      >
        <SelectTrigger
          id="ticket-filter-severity"
          aria-label={t.tickets.severityLabel}
          className="w-full sm:w-auto sm:min-w-52"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{t.tickets.filterAllSeverities}</SelectItem>
          <SelectItem value="critical">{t.tickets.severities.critical}</SelectItem>
          <SelectItem value="high">{t.tickets.severities.high}</SelectItem>
          <SelectItem value="medium">{t.tickets.severities.medium}</SelectItem>
          <SelectItem value="low">{t.tickets.severities.low}</SelectItem>
        </SelectContent>
      </Select>

      {severity && (
        <Button type="button" variant="ghost" size="sm" onClick={() => navigate(undefined)}>
          <X className="size-4" strokeWidth={2} aria-hidden />
          {t.tickets.clearFilters}
        </Button>
      )}
    </div>
  );
}
