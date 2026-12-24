export interface DevicePort {
  captureCompressedPhoto(options: {
    maxWidth?: number;
    quality?: number;
  }): Promise<{ blob: Blob; previewUrl: string; width: number; height: number }>;
  scanQrCode(): Promise<string>;
  getCurrentLocation(): Promise<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  }>;
  getRuntimeMode(): 'web' | 'liff';
}
