'use client';

import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  Loader2,
} from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { TicketSeverity, TicketStatus } from '@laundro/mod-asset';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  const cardRef = useRef<HTMLDivElement>(null);

  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>(ticket.status);
  const [repairCostThb, setRepairCostThb] = useState(
    (ticket.repairCostSatang / 100).toFixed(2)
  );
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setSelectedStatus(ticket.status);
  }, [ticket.status]);

  useEffect(() => {
    setRepairCostThb((ticket.repairCostSatang / 100).toFixed(2));
  }, [ticket.repairCostSatang]);

  useEffect(() => {
    if (highlighted && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlighted]);

  useEffect(() => {
    if (statusState.error) toast.error(statusState.error);
    if (statusState.success) toast.success(statusState.success);
  }, [statusState]);

  useEffect(() => {
    if (resolveState.error) toast.error(resolveState.error);
    if (resolveState.success) toast.success(resolveState.success);
  }, [resolveState]);

  const feedbackError = statusState.error ?? resolveState.error;
  const isAlreadyResolved = ticket.status === 'resolved' || ticket.status === 'closed';

  const statusLabels: Record<TicketStatus, string> = {
    open: t.tickets.filters.open,
    in_progress: t.tickets.filters.in_progress,
    resolved: t.tickets.filters.resolved,
    closed: t.tickets.filters.closed,
  };

  const activePhotoUrl =
    lightboxIdx !== null ? ticket.signedPhotoUrls[lightboxIdx] ?? null : null;

  const statusSelectId = `ticket-${ticket.id}-status`;
  const costInputId = `ticket-${ticket.id}-cost`;

  return (
    <div ref={cardRef}>
      <Card className={highlighted ? 'border-primary ring-2 ring-primary/20' : undefined}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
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
              <button
                key={url}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group relative block h-24 w-24 overflow-hidden rounded-md border border-border bg-muted text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                aria-label={
                  isTh
                    ? `เปิดดูรูปใบแจ้งซ่อมที่ ${idx + 1}`
                    : `View ticket photo ${idx + 1}`
                }
              >
                {brokenImages[idx] ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-caption text-muted-foreground">
                    <ImageOff className="size-5" strokeWidth={2} aria-hidden />
                    <span className="text-[11px] leading-tight">
                      {isTh ? 'โหลดรูปไม่ได้' : 'Image unavailable'}
                    </span>
                  </div>
                ) : (
                  <img
                    src={url}
                    alt={`Ticket photo ${idx + 1}`}
                    onError={() =>
                      setBrokenImages((prev) => ({
                        ...prev,
                        [idx]: true,
                      }))
                    }
                    className="h-24 w-24 object-cover"
                  />
                )}
              </button>
            ))}
          </div>
        )}

        {feedbackError && (
          <Alert tone="error" className="mt-4">
            {feedbackError}
          </Alert>
        )}

        <div className="mt-4 flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <form
            action={statusDispatch}
            className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end"
          >
            <input type="hidden" name="ticketId" value={ticket.id} />
            <div className="w-full sm:w-44">
              <label
                htmlFor={statusSelectId}
                className="mb-1 block text-caption font-semibold text-muted-foreground"
              >
                {t.common.status}
              </label>
              <Select
                id={statusSelectId}
                name="status"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as TicketStatus)}
                className="w-full"
              >
                <option value="open">{statusLabels.open}</option>
                <option value="in_progress">{statusLabels.in_progress}</option>
                <option value="resolved">{statusLabels.resolved}</option>
                <option value="closed">{statusLabels.closed}</option>
              </Select>
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={statusPending}
              aria-busy={statusPending}
              className="w-full sm:w-auto"
            >
              {statusPending && <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />}
              {statusPending ? t.common.saving : t.common.save}
            </Button>
          </form>

          <form
            ref={resolveFormRef}
            action={resolveDispatch}
            className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end"
          >
            <input type="hidden" name="ticketId" value={ticket.id} />
            <div className="w-full sm:w-36">
              <label
                htmlFor={costInputId}
                className="mb-1 block text-caption font-semibold text-muted-foreground"
              >
                {t.tickets.repairCost}
              </label>
              <Input
                id={costInputId}
                name="repairCostThb"
                type="number"
                min="0"
                step="0.01"
                value={repairCostThb}
                onChange={(e) => setRepairCostThb(e.target.value)}
                disabled={isAlreadyResolved || resolvePending}
                className="w-full tabular-nums"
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
                <Button
                  type="button"
                  disabled={resolvePending || isAlreadyResolved}
                  aria-busy={resolvePending}
                  className="w-full sm:w-auto"
                >
                  {resolvePending ? (
                    <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />
                  ) : (
                    <CheckCircle2 className="size-5" strokeWidth={2} aria-hidden />
                  )}
                  {resolvePending
                    ? t.common.saving
                    : isAlreadyResolved
                      ? statusLabels[ticket.status]
                      : t.tickets.resolveTicket}
                </Button>
              }
            />
          </form>
        </div>

        {/* Photo Lightbox Dialog */}
        <Dialog
          open={lightboxIdx !== null}
          onOpenChange={(open) => {
            if (!open) setLightboxIdx(null);
          }}
        >
          <DialogContent className="max-w-3xl" closeLabel={t.common.close}>
            <DialogHeader>
              <DialogTitle>{ticket.title}</DialogTitle>
              <DialogDescription>
                {lightboxIdx !== null
                  ? `${isTh ? 'รูปที่' : 'Photo'} ${lightboxIdx + 1} / ${ticket.signedPhotoUrls.length}`
                  : ''}
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="flex items-center justify-center bg-muted/40">
              {activePhotoUrl && lightboxIdx !== null && !brokenImages[lightboxIdx] ? (
                <img
                  src={activePhotoUrl}
                  alt={`Ticket photo ${lightboxIdx + 1}`}
                  onError={() =>
                    setBrokenImages((prev) => ({
                      ...prev,
                      [lightboxIdx]: true,
                    }))
                  }
                  className="max-h-[65dvh] w-auto max-w-full rounded-md object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-supporting text-muted-foreground">
                  <ImageOff className="size-8" strokeWidth={2} aria-hidden />
                  <p>
                    {isTh
                      ? 'ไม่สามารถแสดงรูปภาพนี้ได้ ลิงก์อาจหมดอายุ'
                      : 'Unable to display this image. The signed link may have expired.'}
                  </p>
                </div>
              )}
            </DialogBody>
            <DialogFooter className="items-center sm:justify-between">
              <div className="flex items-center gap-2">
                {ticket.signedPhotoUrls.length > 1 && lightboxIdx !== null && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setLightboxIdx(
                          (lightboxIdx - 1 + ticket.signedPhotoUrls.length) %
                            ticket.signedPhotoUrls.length
                        )
                      }
                    >
                      <ChevronLeft className="size-4" strokeWidth={2} aria-hidden />
                      {isTh ? 'ก่อนหน้า' : 'Prev'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setLightboxIdx((lightboxIdx + 1) % ticket.signedPhotoUrls.length)
                      }
                    >
                      {isTh ? 'ถัดไป' : 'Next'}
                      <ChevronRight className="size-4" strokeWidth={2} aria-hidden />
                    </Button>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {activePhotoUrl && (
                  <a
                    href={activePhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClasses({ variant: 'outline', size: 'sm' })}
                  >
                    <ExternalLink className="size-4" strokeWidth={2} aria-hidden />
                    {isTh ? 'เปิดแท็บใหม่' : 'Open original'}
                  </a>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setLightboxIdx(null)}
                >
                  {t.common.close}
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    </div>
  );
}
