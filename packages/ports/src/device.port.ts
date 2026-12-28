export interface CapturePhotoOptions {
  maxWidth?: number;
  quality?: number;
  locale?: 'th' | 'en';
}

export interface ScanQrCodeOptions {
  title?: string;
  cancelLabel?: string;
  locale?: 'th' | 'en';
}

export interface GetCurrentLocationOptions {
  locale?: 'th' | 'en';
}

export interface DevicePort {
  captureCompressedPhoto(options?: CapturePhotoOptions): Promise<{
    blob: Blob;
    previewUrl: string;
    width: number;
    height: number;
  } | null>;
  scanQrCode(options?: ScanQrCodeOptions): Promise<string | null>;
  getCurrentLocation(options?: GetCurrentLocationOptions): Promise<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  }>;
  getRuntimeMode(): 'web' | 'liff';
}
