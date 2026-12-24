import Link from 'next/link';
import type { TicketStatus } from '@laundro/mod-asset';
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
  const [ctx, { status, ticketId }, { locale, t }] = await Promise.all([
    requireTenantContextOrRedirect(),
    searchParams,
    getServerI18n(),
  ]);

  const statusTabs: Array<{ value?: TicketStatus; label: string }> = [
    { value: undefined, label: t.tickets.filters.all },
    { value: 'open', label: t.tickets.filters.open },
    { value: 'in_progress', label: t.tickets.filters.in_progress },
    { value: 'resolved', label: t.tickets.filters.resolved },
    { value: 'closed', label: locale === 'th' ? 'ปิดงานแล้ว' : 'Closed' },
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
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          {t.nav.tickets}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
          {t.tickets.title}
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">{t.tickets.subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {statusTabs.map((tab) => {
          const isCurrent = activeStatus === tab.value;
          const href = tab.value
            ? `/admin/tickets?status=${tab.value}`
            : '/admin/tickets';
          return (
            <Link
              key={tab.value ?? 'all'}
              href={href}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                isCurrent
                  ? 'bg-[#2D3136] text-white'
                  : 'border border-[#E6E5E0] bg-white text-[#646B73] hover:text-[#2D3136]'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <section className="space-y-3">
        {tickets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCDCD5] bg-white/70 p-10 text-center">
            <p className="text-sm font-medium text-[#2D3136]">{t.tickets.noTickets}</p>
          </div>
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
    </div>
  );
}
