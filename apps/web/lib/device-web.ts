'use client';

import imageCompression from 'browser-image-compression';
import {
  ExternalProviderError,
  ForbiddenError,
  ValidationError,
} from '@laundro/kernel';
import type {
  CapturePhotoOptions,
  DevicePort,
  GetCurrentLocationOptions,
  ScanQrCodeOptions,
} from '@laundro/ports';

async function readImageDimensions(
  blob: Blob,
  previewUrl: string
): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dims;
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = previewUrl;
  });
}

function pickImageFileFromDevice(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';

    let settled = false;
    let focusFallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (focusFallbackTimer !== null) {
        clearTimeout(focusFallbackTimer);
        focusFallbackTimer = null;
      }
      window.removeEventListener('focus', onWindowFocus);
      input.onchange = null;
      input.oncancel = null;
      input.remove();
    };

    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(file);
    };

    const onWindowFocus = () => {
      // On iOS Safari / WebView, native file picker cancel often omits `oncancel`
      // and only fires `window` `focus`. Give `onchange` a short window to fire first.
      if (focusFallbackTimer !== null) {
        clearTimeout(focusFallbackTimer);
      }
      focusFallbackTimer = setTimeout(() => {
        if (!settled) {
          const selected = input.files?.[0] ?? null;
          finish(selected);
        }
      }, 600);
    };

    input.onchange = () => {
      const file = input.files?.[0] ?? null;
      finish(file);
    };

    input.oncancel = () => {
      finish(null);
    };

    window.addEventListener('focus', onWindowFocus);
    document.body.appendChild(input);
    input.click();
  });
}

const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_COMPRESSED_IMAGE_BYTES = 200 * 1024; // 200 KB per AGENTS.md standard

export class WebDeviceAdapter implements DevicePort {
  async captureCompressedPhoto(
    options: CapturePhotoOptions = {}
  ): Promise<{ blob: Blob; previewUrl: string; width: number; height: number } | null> {
    const isTh = (options.locale ?? 'th') === 'th';

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new ExternalProviderError(
        isTh
          ? 'การถ่ายรูปใช้งานได้เฉพาะบนเบราว์เซอร์เท่านั้น'
          : 'Camera capture is only available in a browser.'
      );
    }

    const rawFile = await pickImageFileFromDevice();
    if (!rawFile) {
      // User cancelled camera/file picker — return null cleanly instead of throwing an error
      return null;
    }

    if (rawFile.size > MAX_RAW_IMAGE_BYTES) {
      throw new ValidationError(
        isTh
          ? 'ไฟล์รูปมีขนาดใหญ่เกิน 15 MB กรุณาถ่ายหรือเลือกรูปที่เล็กลง'
          : 'Image file exceeds 15 MB. Please take or choose a smaller photo.'
      );
    }

    const maxWidth = options.maxWidth ?? 1280;
    const initialQuality = options.quality ?? 0.75;

    try {
      let compressed = await imageCompression(rawFile, {
        maxSizeMB: 0.2,
        maxWidthOrHeight: maxWidth,
        useWebWorker: true,
        fileType: 'image/webp',
        initialQuality,
      });

      if (compressed.size > MAX_COMPRESSED_IMAGE_BYTES) {
        compressed = await imageCompression(compressed, {
          maxSizeMB: 0.18,
          maxWidthOrHeight: Math.min(maxWidth, 960),
          useWebWorker: true,
          fileType: 'image/webp',
          initialQuality: 0.6,
        });
      }

      if (compressed.size > MAX_COMPRESSED_IMAGE_BYTES) {
        throw new ValidationError(
          isTh
            ? 'ไม่สามารถย่อขนาดรูปให้ไม่เกิน 200 KB ได้ กรุณาถ่ายรูปใหม่อีกครั้ง'
            : 'Unable to compress photo below 200 KB. Please retake the photo.'
        );
      }

      const blob =
        compressed.type === 'image/webp'
          ? compressed
          : new Blob([await compressed.arrayBuffer()], { type: 'image/webp' });
      const previewUrl = URL.createObjectURL(blob);
      const { width, height } = await readImageDimensions(blob, previewUrl);

      return { blob, previewUrl, width, height };
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ExternalProviderError(
        isTh
          ? 'ไม่สามารถย่อขนาดรูปภาพได้ กรุณาลองใหม่อีกครั้ง'
          : 'Unable to compress image. Please try again.',
        error,
        {
          provider: 'browser-image-compression',
        }
      );
    }
  }

  async scanQrCode(options: ScanQrCodeOptions = {}): Promise<string | null> {
    const isTh = (options.locale ?? 'th') === 'th';

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new ExternalProviderError(
        isTh
          ? 'การสแกน QR ใช้งานได้เฉพาะบนเบราว์เซอร์เท่านั้น'
          : 'QR scanner is only available in a browser.'
      );
    }

    const { Html5Qrcode } = await import('html5-qrcode');

    return new Promise<string | null>((resolve, reject) => {
      const previousActiveElement =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const stamp = Date.now();
      const containerId = `laundro-qr-reader-${stamp}`;
      const titleId = `laundro-qr-title-${stamp}`;

      const overlay = document.createElement('div');
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', titleId);
      overlay.dataset.qrScannerOverlay = 'true';
      overlay.tabIndex = -1;
      // Explicitly set pointer-events:auto so the overlay stays interactive
      // even when Radix Dialog sets pointer-events:none on document.body.
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:9999;pointer-events:auto;background:rgba(20,24,28,0.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;';

      const card = document.createElement('div');
      card.style.cssText =
        'width:100%;max-width:360px;background:#ffffff;border-radius:16px;padding:16px;text-align:center;pointer-events:auto;';

      const title = document.createElement('p');
      title.id = titleId;
      title.textContent =
        options.title ?? (isTh ? 'สแกน QR Code' : 'Scan QR Code');
      title.style.cssText =
        'font-size:15px;font-weight:600;color:#15304B;margin:0 0 12px 0;';

      const readerEl = document.createElement('div');
      readerEl.id = containerId;
      readerEl.style.cssText =
        'width:100%;min-height:260px;overflow:hidden;border-radius:12px;background:#111827;';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = options.cancelLabel ?? (isTh ? 'ยกเลิก' : 'Cancel');
      cancelBtn.style.cssText =
        'margin-top:14px;width:100%;min-height:44px;padding:10px 16px;border-radius:10px;border:1px solid #DCE5EF;background:#EDF1F5;color:#15304B;font-size:15px;font-weight:600;cursor:pointer;pointer-events:auto;';

      card.appendChild(title);
      card.appendChild(readerEl);
      card.appendChild(cancelBtn);
      overlay.appendChild(card);

      // Stop pointer/focus events from bubbling to Radix DismissableLayer on document
      const stopBubble = (event: Event) => {
        event.stopPropagation();
      };
      overlay.addEventListener('pointerdown', stopBubble);
      overlay.addEventListener('mousedown', stopBubble);
      overlay.addEventListener('click', stopBubble);
      overlay.addEventListener('focusin', stopBubble);

      document.body.appendChild(overlay);
      cancelBtn.focus();

      const scanner = new Html5Qrcode(containerId);
      let settled = false;

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          handleCancel();
        }
      };

      const teardown = async () => {
        window.removeEventListener('keydown', onKeyDown, true);
        overlay.removeEventListener('pointerdown', stopBubble);
        overlay.removeEventListener('mousedown', stopBubble);
        overlay.removeEventListener('click', stopBubble);
        overlay.removeEventListener('focusin', stopBubble);
        try {
          if (scanner.isScanning) {
            await scanner.stop();
          }
          scanner.clear();
        } catch {
          // Ignore scanner teardown errors
        }
        overlay.remove();
        previousActiveElement?.focus();
      };

      const handleCancel = () => {
        if (settled) return;
        settled = true;
        void teardown().finally(() => {
          resolve(null);
        });
      };

      window.addEventListener('keydown', onKeyDown, true);
      cancelBtn.onclick = handleCancel;

      void scanner
        .start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (settled) return;
            settled = true;
            void teardown().finally(() => {
              resolve(decodedText);
            });
          },
          () => {
            // Frame without QR code; ignore
          }
        )
        .catch((error: unknown) => {
          if (settled) return;
          settled = true;
          void teardown().finally(() => {
            reject(
              new ExternalProviderError(
                isTh
                  ? 'ไม่สามารถเปิดกล้องเพื่อสแกน QR ได้ กรุณาอนุญาตสิทธิ์กล้อง (Camera) ในเบราว์เซอร์ หรือเปิดผ่าน Chrome / Safari แล้วลองใหม่อีกครั้ง'
                  : 'Unable to open camera for QR scanning. Please allow camera permission in your browser or open in Chrome / Safari and try again.',
                error,
                { provider: 'html5-qrcode' }
              )
            );
          });
        });
    });
  }

  async getCurrentLocation(
    options: GetCurrentLocationOptions = {}
  ): Promise<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  }> {
    const isTh = (options.locale ?? 'th') === 'th';

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      throw new ExternalProviderError(
        isTh
          ? 'อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง GPS กรุณาเปิดผ่านเบราว์เซอร์ Chrome หรือ Safari'
          : 'This device does not support GPS location. Please open in Chrome or Safari.'
      );
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracyMeters: Math.round(position.coords.accuracy),
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(
              new ForbiddenError(
                isTh
                  ? 'ไม่ได้รับอนุญาตให้เข้าถึงพิกัด GPS กรุณาเปิดสิทธิ์ตำแหน่ง (Location) ในการตั้งค่าเบราว์เซอร์แล้วลองใหม่อีกครั้ง'
                  : 'GPS permission denied. Please enable Location access in your browser settings and try again.',
                err
              )
            );
            return;
          }
          reject(
            new ExternalProviderError(
              isTh
                ? 'ไม่สามารถอ่านพิกัด GPS ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งบริเวณหน้าร้าน'
                : 'Unable to read GPS location right now. Please try again near the storefront.',
              err,
              { provider: 'geolocation' }
            )
          );
        },
        {
          enableHighAccuracy: true,
          timeout: 15_000,
          maximumAge: 10_000,
        }
      );
    });
  }

  getRuntimeMode(): 'web' | 'liff' {
    return 'web';
  }
}

export function createWebDeviceAdapter(): DevicePort {
  return new WebDeviceAdapter();
}
