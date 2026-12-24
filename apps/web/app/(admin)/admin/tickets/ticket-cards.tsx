'use client';

import { useActionState } from 'react';
import type { TicketSeverity, TicketStatus } from '@laundro/mod-asset';
import { useI18n } from '@/lib/i18n/client';
import { formatSatangToThb } from '@/lib/money';
import {
  resolveTicketAction,
  updateTicketStatusAction,
  type ActionState,
} from '../actions';

export interface AdminTicketView {
  id: string;
  branchName: string;
  assetCode: string | null;
  assetName: string | null;
  reporterName: string;
  title: string;
  description: string;
  severity: TicketSeverity;
  status: TicketStatus;
  repairCostSatang: number;
  resolvedAtIso: string | null;
  createdAtIso: string;
  signedPhotoUrls: string[];
}

const INITIAL_STATE: ActionState = {};

const SEVERITY_BADGE: Record<TicketSeverity, string> = {
  low: 'bg-[#F0EFEA] text-[#646B73]',
  medium: 'bg-[#FBF3E4] text-[#8C6126]',
  high: 'bg-[#FBEAE5] text-[#9A4028]',
  critical: 'bg-[#F9E1E1] text-[#8F2B2B]',
};

const STATUS_BADGE: Record<TicketStatus, string> = {
  open: 'bg-[#FBF3E4] text-[#8C6126]',
  in_progress: 'bg-[#E8F0F6] text-[#2F5B78]',
  resolved: 'bg-[#E9F3F0] text-[#2D5A52]',
  closed: 'bg-[#F0EFEA] text-[#646B73]',
};

export function AdminTicketCard({
  ticket,
  highlighted,
}: {
  ticket: AdminTicketView;
  highlighted?: boolean;
}) {
  const { locale, t } = useI18n();
  const [statusState, statusDispatch, statusPending] = useActionState(
    updateTicketStatusAction,
    INITIAL_STATE
  );
  const [resolveState, resolveDispatch, resolvePending] = useActionState(
    resolveTicketAction,
    INITIAL_STATE
  );

  const feedbackError = statusState.error ?? resolveState.error;
  const feedbackSuccess = statusState.success ?? resolveState.success;
  const dateLocale = locale === 'th' ? 'th-TH' : 'en-US';
  const statusLabels: Record<TicketStatus, string> = {
    open: t.tickets.filters.open,
    in_progress: t.tickets.filters.in_progress,
    resolved: t.tickets.filters.resolved,
    closed: locale === 'th' ? 'ปิดงานแล้ว' : 'Closed',
  };

  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-xs ${
        highlighted ? 'border-[#3B6E6C] ring-1 ring-[#3B6E6C]/25' : 'border-[#E6E5E0]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${SEVERITY_BADGE[ticket.severity]}`}
            >
              {t.tickets.severities[ticket.severity]}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE[ticket.status]}`}
            >
              {statusLabels[ticket.status]}
            </span>
            <span className="rounded bg-[#F2F2EE] px-2 py-0.5 text-xs font-medium text-[#2D3136]">
              {ticket.assetCode
                ? `${ticket.assetCode}${ticket.assetName ? ` — ${ticket.assetName}` : ''}`
                : t.tickets.generalIssue}
            </span>
          </div>

          <h2 className="mt-2 text-base font-semibold text-[#2D3136]">{ticket.title}</h2>
          <p className="mt-1 text-sm text-[#4F565E]">{ticket.description}</p>

          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#646B73]">
            <span>
              {t.common.branch}: {ticket.branchName}
            </span>
            <span>
              {t.tickets.reportedBy}: {ticket.reporterName}
            </span>
            <span>
              {new Date(ticket.createdAtIso).toLocaleString(dateLocale, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
            {ticket.repairCostSatang > 0 && (
              <span className="font-medium text-[#2D3136]">
                {t.tickets.repairCost}: {formatSatangToThb(ticket.repairCostSatang)}
              </span>
            )}
          </div>
        </div>
      </div>

      {ticket.signedPhotoUrls.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {ticket.signedPhotoUrls.map((url, idx) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="block overflow-hidden rounded-xl border border-[#E6E5E0]"
            >
              <img
                src={url}
                alt={`Ticket photo ${idx + 1}`}
                className="h-24 w-24 object-cover transition hover:scale-105"
              />
            </a>
          ))}
        </div>
      )}

      {feedbackError && (
        <div className="mt-4 rounded-xl border border-[#E8C5C5] bg-[#FDF6F6] px-3.5 py-2 text-xs text-[#8F3B3B]">
          {feedbackError}
        </div>
      )}
      {feedbackSuccess && (
        <div className="mt-4 rounded-xl border border-[#C6DDD8] bg-[#F2F8F6] px-3.5 py-2 text-xs text-[#2D5A52]">
          {feedbackSuccess}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-[#EFEFEA] pt-4">
        <form action={statusDispatch} className="flex items-end gap-2">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <div>
            <label className="block text-[11px] font-medium text-[#646B73]">
              {t.common.status}
            </label>
            <select
              name="status"
              defaultValue={ticket.status}
              className="mt-1 rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#2D3136]"
            >
              <option value="open">{statusLabels.open}</option>
              <option value="in_progress">{statusLabels.in_progress}</option>
              <option value="resolved">{statusLabels.resolved}</option>
              <option value="closed">{statusLabels.closed}</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={statusPending}
            className="rounded-lg border border-[#E6E5E0] bg-[#FAFAF8] px-3 py-1.5 text-xs font-medium text-[#2D3136] transition hover:bg-[#F2F2EE] disabled:opacity-60"
          >
            {statusPending ? t.common.saving : t.common.save}
          </button>
        </form>

        <form action={resolveDispatch} className="flex items-end gap-2">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <div>
            <label className="block text-[11px] font-medium text-[#646B73]">
              {t.tickets.repairCost}
            </label>
            <input
              name="repairCostThb"
              type="number"
              min="0"
              step="0.01"
              defaultValue={(ticket.repairCostSatang / 100).toFixed(2)}
              className="mt-1 w-32 rounded-lg border border-[#DCDCD5] bg-[#FAFAF8] px-3 py-1.5 text-xs text-[#2D3136]"
            />
          </div>
          <button
            type="submit"
            disabled={resolvePending}
            className="rounded-lg bg-[#3B6E6C] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#315C5A] disabled:opacity-60"
          >
            {resolvePending ? t.common.saving : t.tickets.resolveTicket}
          </button>
        </form>
      </div>
    </article>
  );
}
