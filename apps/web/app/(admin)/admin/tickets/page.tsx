import Link from 'next/link';
import type { TicketStatus } from '@laundro/mod-asset';
import { container } from '@/lib/container';
import { requireTenantContextOrRedirect } from '@/lib/session';
import { AdminTicketCard, type AdminTicketView } from './ticket-cards';

const STATUS_TABS: Array<{ value?: TicketStatus; label: string }> = [
  { value: undefined, label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const VALID_STATUSES = new Set<TicketStatus>(['open', 'in_progress', 'resolved', 'closed']);

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; ticketId?: string }>;
}) {
  const ctx = await requireTenantContextOrRedirect();
  const { status, ticketId } = await searchParams;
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
    rawTickets.map(async (t) => {
      const signedPhotoUrls = (
        await Promise.all(
          t.photoKeys.map((key) =>
            container
              .scopedStorage(ctx.orgId)
              .getSignedUrl('shop-media', key, 3600)
              .catch(() => null)
          )
        )
      ).filter((url): url is string => Boolean(url));

      return {
        id: t.id,
        branchName: t.branchName,
        assetCode: t.assetCode,
        assetName: t.assetName,
        reporterName: t.reporterName,
        title: t.title,
        description: t.description,
        severity: t.severity,
        status: t.status,
        repairCostSatang: t.repairCostSatang,
        resolvedAtIso: t.resolvedAt ? t.resolvedAt.toISOString() : null,
        createdAtIso: t.createdAt.toISOString(),
        signedPhotoUrls,
      };
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          Maintenance &amp; Alerts
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#2D3136]">
          Issue Tickets
        </h1>
        <p className="mt-1 text-sm text-[#646B73]">
          Review machine or storefront issues, inspect photos, update status, and record
          repair costs.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const isCurrent = activeStatus === tab.value;
          const href = tab.value
            ? `/admin/tickets?status=${tab.value}`
            : '/admin/tickets';
          return (
            <Link
              key={tab.label}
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
            <p className="text-sm font-medium text-[#2D3136]">No tickets found</p>
            <p className="mt-1 text-xs text-[#646B73]">
              Issues reported from the Maid PWA will appear here and trigger Telegram alerts.
            </p>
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
