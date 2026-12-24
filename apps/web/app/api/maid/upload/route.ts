import { NextResponse } from 'next/server';
import { container } from '@/lib/container';
import { resolveTenantContext } from '@/lib/session';

export async function POST(request: Request) {
  const ctx = await resolveTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const branchId = String(formData.get('branchId') ?? ctx.branchId ?? '').trim();
    const targetModule = String(formData.get('module') ?? 'ops').trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Image file is required.' }, { status: 400 });
    }
    if (!branchId) {
      return NextResponse.json({ error: 'branchId is required.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const payload = {
      branchId,
      buffer: new Uint8Array(arrayBuffer),
      contentType: file.type || 'image/webp',
    };

    const result =
      targetModule === 'asset'
        ? await container.asset.uploadTicketPhoto(ctx, payload)
        : await container.ops.uploadOpsPhoto(ctx, payload);

    if (result.isErr()) {
      const status = result.error.code === 'VALIDATION_ERROR' ? 400 : 502;
      return NextResponse.json({ error: result.error.message }, { status });
    }

    return NextResponse.json({ fileKey: result.value.fileKey }, { status: 200 });
  } catch {
    return NextResponse.json({ error: 'Failed to process photo upload.' }, { status: 500 });
  }
}
