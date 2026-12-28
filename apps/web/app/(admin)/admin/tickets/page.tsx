import Link from 'next/link';
import type { TicketStatus } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { AdminTicketCard, type AdminTicketView } from './ticket-cards';

const VALID_STATUSES = new Set<TicketStatus>(['open', 'in_progress', 'resolved', 'closed']);

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; ticketId?: string }>;
}) {
  const [{ status, ticketId }, { locale, t }] = await Promise.all([
    searchParams,
    getServerI18n(),
  ]);
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (ticketId) params.set('ticketId', ticketId);
  const nextPath = params.toString()
    ? `/admin/tickets?${params.toString()}`
    : '/admin/tickets';

  const ctx = await requireTenantContextOrRedirect(nextPath);
  const isTh = locale === 'th';

  const statusTabs: Array<{ value?: TicketStatus; label: string }> = [
    { value: undefined, label: t.tickets.filters.all },
    { value: 'open', label: t.tickets.filters.open },
    { value: 'in_progress', label: t.tickets.filters.in_progress },
    { value: 'resolved', label: t.tickets.filters.resolved },
    { value: 'closed', label: t.tickets.filters.closed },
  ];

  const activeStatus =
    status && VALID_STATUSES.has(status as TicketStatus)
      ? (status as TicketStatus)
      : undefined;

  const ticketsResult = await container.asset.listTickets(
    ctx,
    activeStatus ? { status: activeStatus } : undefined
  );
  const rawTickets = ticketsResult.isOk() ? ticketsResult.value : [];

  const tickets: AdminTicketView[] = await Promise.all(
    rawTickets.map(async (item) => {
      const signedPhotoUrls = (
        await Promise.all(
          item.photoKeys.map((key) =>
            container
              .scopedStorage(ctx.orgId)
              .getSignedUrl('shop-media', key, 3600)
              .catch(() => null)
          )
        )
      ).filter((url): url is string => Boolean(url));

      return {
        id: item.id,
        branchName: item.branchName,
        assetCode: item.assetCode,
        assetName: item.assetName,
        reporterName: item.reporterName,
        title: item.title,
        description: item.description,
        severity: item.severity,
        status: item.status,
        repairCostSatang: item.repairCostSatang,
        resolvedAtIso: item.resolvedAt ? item.resolvedAt.toISOString() : null,
        createdAtIso: item.createdAt.toISOString(),
        signedPhotoUrls,
      };
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-caption font-semibold text-primary-strong">{t.nav.tickets}</p>
        <h1 className="mt-1 text-title text-foreground">{t.tickets.title}</h1>
        <p className="mt-1 text-supporting text-muted-foreground">{t.tickets.subtitle}</p>
      </div>

      <nav aria-label={t.common.status} className="flex flex-wrap items-center gap-2">
        {statusTabs.map((tab) => {
          const isCurrent = activeStatus === tab.value;
          const href = tab.value
            ? `/admin/tickets?status=${tab.value}`
            : '/admin/tickets';
          return (
            <Link
              key={tab.value ?? 'all'}
              href={href}
              aria-current={isCurrent ? 'page' : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                isCurrent
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {ticketsResult.isErr() ? (
        <Alert tone="error">
          {isTh
            ? 'ไม่สามารถโหลดรายการแจ้งซ่อมได้ กรุณาลองใหม่อีกครั้ง'
            : ticketsResult.error.message}
        </Alert>
      ) : (
        <section className="space-y-4">
          {tickets.length === 0 ? (
            <Card className="border-dashed text-center">
              <p className="text-body font-semibold text-foreground">
                {t.tickets.noTickets}
              </p>
            </Card>
          ) : (
            tickets.map((ticket) => (
              <AdminTicketCard
                key={ticket.id}
                ticket={ticket}
                highlighted={ticketId === ticket.id}
              />
            ))
          )}
        </section>
      )}
    </div>
  );
}
