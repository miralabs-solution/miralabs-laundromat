import Link from 'next/link';
import type { TicketSeverity, TicketStatus } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { container } from '@/lib/container';
import { getServerI18n } from '@/lib/i18n/server';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { AdminTicketCard, type AdminTicketView } from './ticket-cards';
import { TicketSeverityFilter } from './ticket-filters';

const VALID_STATUSES = new Set<TicketStatus>(['open', 'in_progress', 'resolved', 'closed']);
const VALID_SEVERITIES = new Set<TicketSeverity>(['low', 'medium', 'high', 'critical']);
/** Highest first, so the most urgent ticket is the one you see at the top. */
const SEVERITY_RANK: Record<TicketSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; severity?: string; ticketId?: string }>;
}) {
  const [{ status, severity, ticketId }, { locale, t }] = await Promise.all([
    searchParams,
    getServerI18n(),
  ]);
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (severity) params.set('severity', severity);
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
  const activeSeverity =
    severity && VALID_SEVERITIES.has(severity as TicketSeverity)
      ? (severity as TicketSeverity)
      : undefined;

  // Fetched unfiltered so the status chips can carry honest counts; the two
  // filters are then applied here rather than in a second query.
  const ticketsResult = await container.asset.listTickets(ctx);
  const allTickets = ticketsResult.isOk() ? ticketsResult.value : [];

  const statusCounts = allTickets.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  const rawTickets = allTickets
    .filter((item) => (activeStatus ? item.status === activeStatus : true))
    .filter((item) => (activeSeverity ? item.severity === activeSeverity : true))
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        b.createdAt.getTime() - a.createdAt.getTime()
    );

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

      <div className="space-y-3">
        <nav aria-label={t.common.status} className="flex flex-wrap items-center gap-2">
          {statusTabs.map((tab) => {
            const isCurrent = activeStatus === tab.value;
            const tabParams = new URLSearchParams();
            if (tab.value) tabParams.set('status', tab.value);
            if (activeSeverity) tabParams.set('severity', activeSeverity);
            const href = tabParams.toString()
              ? `/admin/tickets?${tabParams.toString()}`
              : '/admin/tickets';
            const count = tab.value ? statusCounts[tab.value] ?? 0 : allTickets.length;
            return (
              <Link
                key={tab.value ?? 'all'}
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-supporting font-semibold transition-colors duration-150 ${
                  isCurrent
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-paper text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 text-caption tabular-nums ${
                    isCurrent ? 'bg-primary-foreground/20' : 'bg-muted'
                  }`}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </nav>

        <TicketSeverityFilter status={activeStatus} severity={activeSeverity} />
      </div>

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
                {activeSeverity ? t.tickets.noTicketsMatchFilter : t.tickets.noTickets}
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
