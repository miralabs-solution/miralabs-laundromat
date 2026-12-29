'use client';

import imageCompression from 'browser-image-compression';
import {
  Bell,
  Crosshair,
  ImagePlus,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Store,
  Trash2,
  WashingMachine,
} from 'lucide-react';
import Link from 'next/link';
import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import type { Branch } from '@laundro/mod-org';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { localizeAdminError } from '@/lib/admin-errors';
import { uploadAdminFile } from '@/lib/admin-upload';
import { createWebDeviceAdapter } from '@/lib/device-web';
import { useI18n } from '@/lib/i18n/client';
import { getBranchActiveMeta } from '@/lib/status';
import {
  createBranchAction,
  createOrganizationAction,
  regenerateBranchQrAction,
  setBranchPhotoAction,
  updateBranchAction,
  type ActionState,
} from '../actions';

const INITIAL_STATE: ActionState = {};
const RADIUS_PRESETS = [50, 100, 200] as const;

/**
 * Accepts a pasted Google Maps URL (`@lat,lng`, `!3dlat!4dlng`, `?q=lat,lng`)
 * or a plain `lat, lng` pair and returns 7-decimal coordinate strings.
 */
export function parseCoordinateInput(
  raw: string
): { lat: string; lng: string } | null {
  const text = raw.trim();
  if (!text) return null;

  const patterns: RegExp[] = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|destination|center)=(-?\d+(?:\.\d+)?)[,%2C\s]+(-?\d+(?:\.\d+)?)/i,
    /^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat: lat.toFixed(7), lng: lng.toFixed(7) };
    }
  }
  return null;
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-supporting font-semibold text-foreground"
    >
      {children}
    </label>
  );
}

function FormSection({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: typeof Store;
  title: string;
  /** Rendered right-aligned on the heading row. */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="flex items-center gap-2 text-caption font-semibold tracking-wide text-primary-strong uppercase">
          <Icon className="size-4" strokeWidth={2} aria-hidden />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function CreateOrganizationForm({
  defaultDisplayName,
  defaultPhone,
}: {
  defaultDisplayName?: string;
  defaultPhone?: string;
}) {
  const { t } = useI18n();
  const [state, dispatch, isPending] = useActionState(
    createOrganizationAction,
    INITIAL_STATE
  );
  const [orgName, setOrgName] = useState('');
  const [ownerDisplayName, setOwnerDisplayName] = useState(defaultDisplayName ?? '');
  const [ownerPhone, setOwnerPhone] = useState(defaultPhone ?? '');

  useEffect(() => {
    if (state.error) toast.error(state.error);
    if (state.success) toast.success(state.success);
  }, [state]);

  return (
    <Card className="mx-auto max-w-lg">
      <p className="text-caption font-semibold text-primary-strong">
        {t.common.ownerConsole}
      </p>
      <h1 className="mt-1 text-title text-foreground">{t.branches.orgSetupTitle}</h1>
      <p className="mt-1 text-supporting text-muted-foreground">
        {t.branches.orgSetupSubtitle}
      </p>

      <form action={dispatch} className="mt-6 space-y-4">
        <div>
          <FieldLabel htmlFor="org-name">{t.branches.orgNameLabel}</FieldLabel>
          <Input
            id="org-name"
            name="name"
            type="text"
            required
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder={t.branches.orgNamePlaceholder}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="owner-name">{t.auth.fullName}</FieldLabel>
            <Input
              id="owner-name"
              name="ownerDisplayName"
              type="text"
              required
              autoComplete="name"
              value={ownerDisplayName}
              onChange={(e) => setOwnerDisplayName(e.target.value)}
              placeholder={t.auth.namePlaceholder}
            />
          </div>
          <div>
            <FieldLabel htmlFor="owner-phone">{t.auth.phone}</FieldLabel>
            <Input
              id="owner-phone"
              name="ownerPhone"
              type="tel"
              required
              autoComplete="tel"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder={t.auth.phonePlaceholder}
            />
          </div>
        </div>

        {state.error && <Alert tone="error">{state.error}</Alert>}

        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          aria-busy={isPending}
          className="w-full"
        >
          {isPending && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
          {isPending ? t.common.saving : t.branches.createOrgButton}
        </Button>
      </form>
    </Card>
  );
}

function BranchFormDialog({
  branch,
  photoUrl,
  trigger,
}: {
  /** Omit to create a new branch. */
  branch?: Branch;
  photoUrl?: string | null;
  trigger: React.ReactNode;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const isEdit = Boolean(branch);
  const device = useMemo(() => createWebDeviceAdapter(), []);

  const [open, setOpen] = useState(false);
  const [state, dispatch, isPending] = useActionState(
    isEdit ? updateBranchAction : createBranchAction,
    INITIAL_STATE
  );

  const [name, setName] = useState(branch?.name ?? '');
  const [description, setDescription] = useState(branch?.description ?? '');
  const [address, setAddress] = useState(branch?.address ?? '');
  const [lat, setLat] = useState(branch?.lat ?? '');
  const [lng, setLng] = useState(branch?.lng ?? '');
  const [checkinRadiusMeters, setCheckinRadiusMeters] = useState(
    branch ? String(branch.checkinRadiusMeters) : '100'
  );
  const [telegramChatId, setTelegramChatId] = useState(branch?.telegramChatId ?? '');
  const [isActive, setIsActive] = useState(branch?.isActive === false ? 'false' : 'true');

  const [coordPaste, setCoordPaste] = useState('');
  const [locating, setLocating] = useState(false);

  const [photoKey, setPhotoKey] = useState(branch?.photoKey ?? '');
  const [photoPreview, setPhotoPreview] = useState<string | null>(photoUrl ?? null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const pendingPhotoRef = useRef<Blob | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handledStateRef = useRef<ActionState | null>(null);

  const busy = isPending || photoBusy;
  const idPrefix = isEdit ? `branch-${branch?.id}` : 'branch-new';

  const releaseObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const resetForm = useCallback(() => {
    setName(branch?.name ?? '');
    setDescription(branch?.description ?? '');
    setAddress(branch?.address ?? '');
    setLat(branch?.lat ?? '');
    setLng(branch?.lng ?? '');
    setCheckinRadiusMeters(branch ? String(branch.checkinRadiusMeters) : '100');
    setTelegramChatId(branch?.telegramChatId ?? '');
    setIsActive(branch?.isActive === false ? 'false' : 'true');
    setCoordPaste('');
    setPhotoKey(branch?.photoKey ?? '');
    setPhotoError(null);
    pendingPhotoRef.current = null;
    releaseObjectUrl();
    setPhotoPreview(photoUrl ?? null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [branch, photoUrl, releaseObjectUrl]);

  useEffect(() => () => releaseObjectUrl(), [releaseObjectUrl]);

  useEffect(() => {
    if (handledStateRef.current === state) return;
    handledStateRef.current = state;

    if (state.error) toast.error(state.error);
    if (!state.success) return;

    const finalize = async () => {
      const newBranchId = state.createdBranchId;
      const pendingPhoto = pendingPhotoRef.current;

      if (newBranchId && pendingPhoto) {
        setPhotoBusy(true);
        try {
          const uploadedKey = await uploadAdminFile({
            file: pendingPhoto,
            filename: 'branch.webp',
            branchId: newBranchId,
            module: 'branch',
            locale,
            translateError: localizeAdminError,
          });
          const photoResult = await setBranchPhotoAction(newBranchId, uploadedKey);
          if (photoResult.error) toast.error(photoResult.error);
        } catch (error) {
          toast.error(
            error instanceof Error
              ? error.message
              : isTh
                ? 'อัปโหลดรูปหน้าร้านไม่สำเร็จ สาขาถูกสร้างแล้ว แก้ไขเพื่อเพิ่มรูปได้ภายหลัง'
                : 'Branch created, but the photo upload failed. Edit the branch to retry.'
          );
        } finally {
          pendingPhotoRef.current = null;
          setPhotoBusy(false);
        }
      }

      toast.success(state.success as string);
      resetForm();
      setOpen(false);
    };

    void finalize();
  }, [state, locale, isTh, resetForm]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && busy) return;
    if (!nextOpen) resetForm();
    setOpen(nextOpen);
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    try {
      const position = await device.getCurrentLocation({ locale });
      setLat(position.latitude.toFixed(7));
      setLng(position.longitude.toFixed(7));
      toast.success(t.branches.locationFilled);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : isTh
            ? 'อ่านพิกัดปัจจุบันไม่สำเร็จ'
            : 'Unable to read your current location.'
      );
    } finally {
      setLocating(false);
    }
  };

  const handleExtractCoords = () => {
    const parsed = parseCoordinateInput(coordPaste);
    if (!parsed) {
      toast.error(t.branches.pasteCoordsFail);
      return;
    }
    setLat(parsed.lat);
    setLng(parsed.lng);
    setCoordPaste('');
    toast.success(t.branches.pasteCoordsOk);
  };

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);

    if (!file.type.startsWith('image/')) {
      const message = isTh
        ? 'รองรับเฉพาะไฟล์รูปภาพเท่านั้น'
        : 'Only image files are supported.';
      setPhotoError(message);
      toast.error(message);
      return;
    }

    setPhotoBusy(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.2,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
        fileType: 'image/webp',
        initialQuality: 0.75,
      });

      if (isEdit && branch) {
        const uploadedKey = await uploadAdminFile({
          file: compressed,
          filename: 'branch.webp',
          branchId: branch.id,
          module: 'branch',
          locale,
          translateError: localizeAdminError,
        });
        setPhotoKey(uploadedKey);
      } else {
        pendingPhotoRef.current = compressed;
      }

      releaseObjectUrl();
      const preview = URL.createObjectURL(compressed);
      objectUrlRef.current = preview;
      setPhotoPreview(preview);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : localizeAdminError(error, locale);
      setPhotoError(message);
      toast.error(message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    pendingPhotoRef.current = null;
    releaseObjectUrl();
    setPhotoPreview(null);
    setPhotoKey('');
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl" closeLabel={t.common.cancel}>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t.branches.editBranchTitle : t.branches.addBranchTitle}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? t.branches.editBranchDialogDesc : t.branches.addBranchDialogDesc}
          </DialogDescription>
        </DialogHeader>

        <form action={dispatch} className="contents">
          {isEdit && branch && (
            <>
              <input type="hidden" name="branchId" value={branch.id} />
              <input type="hidden" name="photoKey" value={photoKey} />
            </>
          )}

          <DialogBody className="space-y-7">
            <FormSection
              icon={Store}
              title={t.branches.sectionShopInfo}
              action={
                isEdit ? (
                  <div className="flex items-center gap-2.5">
                    <input type="hidden" name="isActive" value={isActive} />
                    <label
                      htmlFor={`${idPrefix}-status`}
                      className="text-supporting font-semibold text-foreground"
                    >
                      {t.common.status}
                    </label>
                    <span className="text-caption text-muted-foreground">
                      {isActive === 'true' ? t.common.active : t.common.inactive}
                    </span>
                    <Switch
                      id={`${idPrefix}-status`}
                      checked={isActive === 'true'}
                      onCheckedChange={(next) => setIsActive(next ? 'true' : 'false')}
                      disabled={busy}
                    />
                  </div>
                ) : undefined
              }
            >
              <div>
                <FieldLabel htmlFor={`${idPrefix}-name`}>
                  {t.branches.branchName} *
                </FieldLabel>
                <Input
                  id={`${idPrefix}-name`}
                  name="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.branches.branchNamePlaceholder}
                />
              </div>

              <div>
                <FieldLabel htmlFor={`${idPrefix}-description`}>
                  {t.branches.description}
                </FieldLabel>
                <Textarea
                  id={`${idPrefix}-description`}
                  name="description"
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.branches.descriptionPlaceholder}
                />
              </div>

              <div>
                <span className="mb-1.5 block text-supporting font-semibold text-foreground">
                  {t.branches.photo}
                </span>
                <div className="flex flex-wrap items-start gap-4">
                  <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt={`${t.branches.photoAlt} ${name || branch?.name || ''}`.trim()}
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImagePlus
                        className="size-7 text-muted-foreground"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        id={`${idPrefix}-photo`}
                        type="file"
                        accept="image/*"
                        className="peer sr-only"
                        disabled={busy}
                        onChange={(e) => void handlePhotoChange(e.target.files?.[0])}
                        aria-describedby={`${idPrefix}-photo-hint`}
                      />
                      <label
                        htmlFor={`${idPrefix}-photo`}
                        className={`${buttonClasses({ variant: 'outline', size: 'sm' })} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-60`}
                      >
                        {photoBusy ? (
                          <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
                        ) : (
                          <ImagePlus className="size-4" strokeWidth={2} aria-hidden />
                        )}
                        {photoBusy
                          ? t.branches.photoUploading
                          : photoPreview
                            ? t.branches.changePhoto
                            : t.branches.choosePhoto}
                      </label>
                      {photoPreview && !photoBusy && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleRemovePhoto}
                        >
                          <Trash2 className="size-4" strokeWidth={2} aria-hidden />
                          {t.branches.removePhoto}
                        </Button>
                      )}
                    </div>
                    <p
                      id={`${idPrefix}-photo-hint`}
                      className="text-caption text-muted-foreground"
                    >
                      {t.branches.photoHint}
                      {!isEdit && pendingPhotoRef.current
                        ? ` · ${t.branches.photoPendingCreate}`
                        : ''}
                    </p>
                    {photoError && <Alert tone="error">{photoError}</Alert>}
                  </div>
                </div>
              </div>
            </FormSection>

            <FormSection icon={MapPin} title={t.branches.sectionLocation}>
              <div>
                <FieldLabel htmlFor={`${idPrefix}-address`}>
                  {t.branches.address}
                </FieldLabel>
                <Input
                  id={`${idPrefix}-address`}
                  name="address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.branches.addressPlaceholder}
                />
              </div>

              <div>
                <FieldLabel htmlFor={`${idPrefix}-coord-paste`}>
                  {t.branches.pasteCoordsLabel}
                </FieldLabel>
                <Input
                  id={`${idPrefix}-coord-paste`}
                  type="text"
                  inputMode="text"
                  value={coordPaste}
                  onChange={(e) => setCoordPaste(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleExtractCoords();
                    }
                  }}
                  placeholder={t.branches.pasteCoordsPlaceholder}
                  aria-describedby={`${idPrefix}-gps-hint`}
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExtractCoords}
                    disabled={!coordPaste.trim()}
                  >
                    {t.branches.pasteCoordsButton}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleUseCurrentLocation()}
                    disabled={locating}
                    aria-busy={locating}
                  >
                    {locating ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
                    ) : (
                      <Crosshair className="size-4" strokeWidth={2} aria-hidden />
                    )}
                    {locating ? t.branches.locatingNow : t.branches.useCurrentLocation}
                  </Button>
                </div>
                <p
                  id={`${idPrefix}-gps-hint`}
                  className="mt-1 text-caption text-muted-foreground"
                >
                  {t.branches.gpsHint}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${idPrefix}-lat`}>
                    {t.branches.latitude} *
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-lat`}
                    name="lat"
                    type="number"
                    step="0.0000001"
                    min="-90"
                    max="90"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="13.7367170"
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`${idPrefix}-lng`}>
                    {t.branches.longitude} *
                  </FieldLabel>
                  <Input
                    id={`${idPrefix}-lng`}
                    name="lng"
                    type="number"
                    step="0.0000001"
                    min="-180"
                    max="180"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    placeholder="100.5231860"
                    className="tabular-nums"
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor={`${idPrefix}-radius`}>
                  {t.branches.radiusMeters} *
                </FieldLabel>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id={`${idPrefix}-radius`}
                    name="checkinRadiusMeters"
                    type="number"
                    min={10}
                    max={5000}
                    required
                    value={checkinRadiusMeters}
                    onChange={(e) => setCheckinRadiusMeters(e.target.value)}
                    className="w-32 tabular-nums"
                  />
                  <span className="text-caption text-muted-foreground">
                    {t.branches.radiusPresetHint}:
                  </span>
                  {RADIUS_PRESETS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant={
                        checkinRadiusMeters === String(preset) ? 'secondary' : 'ghost'
                      }
                      size="sm"
                      onClick={() => setCheckinRadiusMeters(String(preset))}
                    >
                      {preset} {t.common.metersShort}
                    </Button>
                  ))}
                </div>
              </div>
            </FormSection>

            <FormSection icon={Bell} title={t.branches.sectionAlerts}>
              <div>
                <FieldLabel htmlFor={`${idPrefix}-telegram`}>
                  {t.branches.telegramChatId}
                </FieldLabel>
                <Input
                  id={`${idPrefix}-telegram`}
                  name="telegramChatId"
                  type="text"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  placeholder="-1001234567890"
                  aria-describedby={`${idPrefix}-telegram-hint`}
                />
                <p
                  id={`${idPrefix}-telegram-hint`}
                  className="mt-1 text-caption text-muted-foreground"
                >
                  {t.branches.telegramHint}
                </p>
              </div>
            </FormSection>

            {state.error && <Alert tone="error">{state.error}</Alert>}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy && <Loader2 className="size-5 animate-spin" strokeWidth={2} aria-hidden />}
              {busy
                ? t.common.saving
                : isEdit
                  ? t.branches.saveChanges
                  : t.branches.addBranchButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddBranchButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const { t } = useI18n();
  return (
    <BranchFormDialog
      trigger={
        <Button className={fullWidth ? 'w-full sm:w-auto' : undefined}>
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.branches.addBranchButton}
        </Button>
      }
    />
  );
}

export function AddFirstBranchButton() {
  const { t } = useI18n();
  return (
    <BranchFormDialog
      trigger={
        <Button>
          <Plus className="size-4" strokeWidth={2} aria-hidden />
          {t.branches.addFirstBranch}
        </Button>
      }
    />
  );
}

export function RegenerateQrButton({
  branchId,
  branchName,
}: {
  branchId: string;
  branchName: string;
}) {
  const { locale, t } = useI18n();
  const isTh = locale === 'th';
  const [qrPending, setQrPending] = useState(false);

  const handleRegenerateQr = async () => {
    setQrPending(true);
    try {
      const res = await regenerateBranchQrAction(branchId);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          res.success ??
            (isTh
              ? 'สร้างรหัส QR เช็กอินใหม่เรียบร้อยแล้ว กรุณาพิมพ์แผ่น QR ใหม่'
              : 'Branch check-in QR regenerated. Please print the new QR sheet.')
        );
      }
    } catch {
      toast.error(
        isTh ? 'ไม่สามารถสร้าง QR ใหม่ได้ กรุณาลองอีกครั้ง' : 'Failed to regenerate QR code.'
      );
    } finally {
      setQrPending(false);
    }
  };

  return (
    <ConfirmDialog
      destructive
      title={
        isTh
          ? `สร้าง QR เช็กอินใหม่สำหรับ "${branchName}" ใช่หรือไม่?`
          : `Regenerate Check-In QR for "${branchName}"?`
      }
      description={
        isTh
          ? 'สติกเกอร์ QR เช็กอินที่พิมพ์ติดหน้าร้านไว้เดิมจะใช้งานไม่ได้ทันที พนักงานต้องสแกนจากแผ่น QR ใหม่เท่านั้น'
          : 'Printed check-in QR stickers currently posted at this branch will stop working immediately. You will need to print and replace them.'
      }
      confirmLabel={t.branches.regenerateQr}
      cancelLabel={t.common.cancel}
      pending={qrPending}
      onConfirm={handleRegenerateQr}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={qrPending}
          aria-busy={qrPending}
        >
          {qrPending ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={2} aria-hidden />
          ) : (
            <QrCode className="size-4" strokeWidth={2} aria-hidden />
          )}
          {qrPending ? t.common.pleaseWait : t.branches.regenerateQr}
        </Button>
      }
    />
  );
}

export function BranchCard({
  branch,
  photoUrl = null,
  canEdit = true,
}: {
  branch: Branch;
  photoUrl?: string | null;
  canEdit?: boolean;
}) {
  const { locale, t } = useI18n();

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 gap-4">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={`${t.branches.photoAlt} ${branch.name}`}
              className="size-16 shrink-0 rounded-md border border-border object-cover"
            />
          ) : (
            <div className="flex size-16 shrink-0 items-center justify-center rounded-md border border-border bg-muted">
              <Store className="size-6 text-muted-foreground" strokeWidth={1.5} aria-hidden />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-section text-foreground">{branch.name}</h3>
              <StatusBadge status={getBranchActiveMeta(branch.isActive, locale)} />
            </div>
            {branch.description && (
              <p className="mt-1 text-supporting text-foreground">{branch.description}</p>
            )}
            {branch.address && (
              <p className="mt-1 text-supporting text-muted-foreground">{branch.address}</p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-caption tabular-nums text-muted-foreground">
              <span>
                GPS:{' '}
                <strong className="font-semibold text-foreground">
                  {branch.lat}, {branch.lng}
                </strong>
              </span>
              <span>
                {t.branches.radiusMeters}:{' '}
                <strong className="font-semibold text-foreground">
                  {branch.checkinRadiusMeters} {t.common.metersShort}
                </strong>
              </span>
              {branch.telegramChatId && (
                <span>
                  <span translate="no">Telegram</span>:{' '}
                  <strong className="font-semibold text-foreground">
                    {branch.telegramChatId}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/assets?branchId=${branch.id}`}
            className={buttonClasses({ variant: 'outline', size: 'sm' })}
          >
            <WashingMachine className="size-4" strokeWidth={2} aria-hidden />
            {t.branches.viewAssets}
          </Link>
          <Link
            href={`/admin/branches/${branch.id}/qr-print`}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            <Printer className="size-4" strokeWidth={2} aria-hidden />
            {t.branches.printQrSheet}
          </Link>
          {canEdit && (
            <BranchFormDialog
              branch={branch}
              photoUrl={photoUrl}
              trigger={
                <Button variant="outline" size="sm">
                  <Pencil className="size-4" strokeWidth={2} aria-hidden />
                  {t.common.edit}
                </Button>
              }
            />
          )}
        </div>
      </div>
    </Card>
  );
}
