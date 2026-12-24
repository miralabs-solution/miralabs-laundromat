'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';
import { useActionState, useRef } from 'react';
import type { TicketSeverity, TicketStatus } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { formatDateTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n/client';
import { formatSatangToThb } from '@/lib/money';
import { getTicketSeverityMeta, getTicketStatusMeta } from '@/lib/status';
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

export function AdminTicketCard({
  ticket,
  highlighted,
}: {
  ticket: AdminTicketView;
  highlighted?: boolean;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [statusState, statusDispatch, statusPending] = useActionState(
    updateTicketStatusAction,
    INITIAL_STATE
  );
  const [resolveState, resolveDispatch, resolvePending] = useActionState(
    resolveTicketAction,
    INITIAL_STATE
  );
  const resolveFormRef = useRef<HTMLFormElement>(null);

  const feedbackError = statusState.error ?? resolveState.error;
  const feedbackSuccess = statusState.success ?? resolveState.success;
  const statusLabels: Record<TicketStatus, string> = {
    open: t.tickets.filters.open,
    in_progress: t.tickets.filters.in_progress,
    resolved: t.tickets.filters.resolved,
    closed: isTh ? 'ปิดงานแล้ว' : 'Closed',
  };

  return (
    <Card className={highlighted ? 'border-primary ring-2 ring-primary/20' : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={getTicketSeverityMeta(ticket.severity, locale)} />
            <StatusBadge status={getTicketStatusMeta(ticket.status, locale)} />
            <span className="rounded-md bg-muted px-2.5 py-0.5 text-caption font-semibold text-foreground">
              {ticket.assetCode
                ? `${ticket.assetCode}${ticket.assetName ? ` — ${ticket.assetName}` : ''}`
                : t.tickets.generalIssue}
            </span>
          </div>

          <h2 className="mt-2.5 text-section text-foreground">{ticket.title}</h2>
          <p className="mt-1 text-supporting text-muted-foreground">{ticket.description}</p>

          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-caption tabular-nums text-muted-foreground">
            <span>
              {t.common.branch}: {ticket.branchName}
            </span>
            <span>
              {t.tickets.reportedBy}: {ticket.reporterName}
            </span>
            <span>{formatDateTime(ticket.createdAtIso, locale)}</span>
            {ticket.repairCostSatang > 0 && (
              <span className="font-semibold text-foreground">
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
              className="block overflow-hidden rounded-md border border-border"
            >
              <img
                src={url}
                alt={`Ticket photo ${idx + 1}`}
                className="h-24 w-24 object-cover"
              />
            </a>
          ))}
        </div>
      )}

      {feedbackError && (
        <Alert tone="error" className="mt-4">
          {feedbackError}
        </Alert>
      )}
      {feedbackSuccess && (
        <Alert tone="success" className="mt-4">
          {feedbackSuccess}
        </Alert>
      )}

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-border pt-4">
        <form action={statusDispatch} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <div>
            <label className="mb-1 block text-caption font-semibold text-muted-foreground">
              {t.common.status}
            </label>
            <Select name="status" defaultValue={ticket.status} className="w-44">
              <option value="open">{statusLabels.open}</option>
              <option value="in_progress">{statusLabels.in_progress}</option>
              <option value="resolved">{statusLabels.resolved}</option>
              <option value="closed">{statusLabels.closed}</option>
            </Select>
          </div>
          <Button type="submit" variant="outline" aria-busy={statusPending}>
            {statusPending && <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />}
            {statusPending ? t.common.saving : t.common.save}
          </Button>
        </form>

        <form ref={resolveFormRef} action={resolveDispatch} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <div>
            <label className="mb-1 block text-caption font-semibold text-muted-foreground">
              {t.tickets.repairCost}
            </label>
            <Input
              name="repairCostThb"
              type="number"
              min="0"
              step="0.01"
              defaultValue={(ticket.repairCostSatang / 100).toFixed(2)}
              className="w-36 tabular-nums"
            />
          </div>
          <ConfirmDialog
            title={isTh ? 'ยืนยันปิดงานซ่อมและบันทึกค่าใช้จ่าย?' : 'Resolve ticket & save repair cost?'}
            description={
              isTh
                ? 'ระบบจะเปลี่ยนสถานะใบแจ้งซ่อมนี้เป็น "ซ่อมเสร็จแล้ว" และบันทึกยอดค่าซ่อมตามที่ระบุ'
                : 'This will mark the ticket as resolved and record the repair cost entered.'
            }
            confirmLabel={t.tickets.resolveTicket}
            cancelLabel={t.common.cancel}
            onConfirm={() => resolveFormRef.current?.requestSubmit()}
            trigger={
              <Button type="button" aria-busy={resolvePending}>
                {resolvePending ? (
                  <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
                ) : (
                  <CheckCircle2 className="size-5" strokeWidth={2} aria-hidden />
                )}
                {resolvePending ? t.common.saving : t.tickets.resolveTicket}
              </Button>
            }
          />
        </form>
      </div>
    </Card>
  );
}
