'use client';

import imageCompression from 'browser-image-compression';
import {
  ExternalProviderError,
  ForbiddenError,
  ValidationError,
} from '@laundro/kernel';
import type { DevicePort } from '@laundro/ports';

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

function pickImageFileFromDevice(): Promise<File> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';

    const cleanup = () => {
      input.remove();
    };

    input.onchange = () => {
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        reject(new ValidationError('ยังไม่ได้เลือกรูปภาพ'));
        return;
      }
      resolve(file);
    };

    input.oncancel = () => {
      cleanup();
      reject(new ValidationError('ยกเลิกการถ่ายรูป'));
    };

    document.body.appendChild(input);
    input.click();
  });
}

const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_COMPRESSED_IMAGE_BYTES = 200 * 1024; // 200 KB per AGENTS.md standard

export class WebDeviceAdapter implements DevicePort {
  async captureCompressedPhoto(options: {
    maxWidth?: number;
    quality?: number;
  } = {}): Promise<{ blob: Blob; previewUrl: string; width: number; height: number }> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new ExternalProviderError('Camera capture is only available in a browser.');
    }

    const rawFile = await pickImageFileFromDevice();
    if (rawFile.size > MAX_RAW_IMAGE_BYTES) {
      throw new ValidationError('ไฟล์รูปมีขนาดใหญ่เกิน 15 MB กรุณาถ่ายหรือเลือกรูปที่เล็กลง');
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
          'ไม่สามารถย่อขนาดรูปให้ไม่เกิน 200 KB ได้ กรุณาถ่ายรูปใหม่อีกครั้ง'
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
      throw new ExternalProviderError('ไม่สามารถย่อขนาดรูปภาพได้ กรุณาลองใหม่อีกครั้ง', error, {
        provider: 'browser-image-compression',
      });
    }
  }

  async scanQrCode(): Promise<string> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new ExternalProviderError('QR scanner is only available in a browser.');
    }

    const { Html5Qrcode } = await import('html5-qrcode');

    return new Promise<string>((resolve, reject) => {
      const containerId = `laundro-qr-reader-${Date.now()}`;
      const overlay = document.createElement('div');
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:9999;background:rgba(20,24,28,0.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;';

      const card = document.createElement('div');
      card.style.cssText =
        'width:100%;max-width:360px;background:#ffffff;border-radius:16px;padding:16px;text-align:center;';

      const title = document.createElement('p');
      title.textContent = 'Scan Branch Check-In QR';
      title.style.cssText =
        'font-size:15px;font-weight:600;color:#2D3136;margin:0 0 12px 0;';

      const readerEl = document.createElement('div');
      readerEl.id = containerId;
      readerEl.style.cssText =
        'width:100%;min-height:260px;overflow:hidden;border-radius:12px;background:#111827;';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.style.cssText =
        'margin-top:14px;width:100%;padding:10px 16px;border-radius:10px;border:1px solid #DCDCD5;background:#F7F7F5;color:#2D3136;font-size:14px;font-weight:500;cursor:pointer;';

      card.appendChild(title);
      card.appendChild(readerEl);
      card.appendChild(cancelBtn);
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      const scanner = new Html5Qrcode(containerId);
      let settled = false;

      const teardown = async () => {
        try {
          if (scanner.isScanning) {
            await scanner.stop();
          }
          scanner.clear();
        } catch {
          // Ignore scanner teardown errors
        }
        overlay.remove();
      };

      cancelBtn.onclick = () => {
        if (settled) return;
        settled = true;
        void teardown().finally(() => {
          reject(new ValidationError('QR scan cancelled.'));
        });
      };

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
                'ไม่สามารถเปิดกล้องเพื่อสแกน QR ได้ กรุณาอนุญาตสิทธิ์กล้อง (Camera) ในเบราว์เซอร์ หรือเปิดผ่าน Chrome / Safari แล้วลองใหม่อีกครั้ง',
                error,
                { provider: 'html5-qrcode' }
              )
            );
          });
        });
    });
  }

  async getCurrentLocation(): Promise<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  }> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      throw new ExternalProviderError(
        'อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง GPS กรุณาเปิดผ่านเบราว์เซอร์ Chrome หรือ Safari'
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
                'ไม่ได้รับอนุญาตให้เข้าถึงพิกัด GPS กรุณาเปิดสิทธิ์ตำแหน่ง (Location) ในการตั้งค่าเบราว์เซอร์แล้วลองใหม่อีกครั้ง',
                err
              )
            );
            return;
          }
          reject(
            new ExternalProviderError(
              'ไม่สามารถอ่านพิกัด GPS ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งบริเวณหน้าร้าน',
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
