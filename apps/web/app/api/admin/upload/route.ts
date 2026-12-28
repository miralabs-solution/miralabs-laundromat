import { NextResponse } from 'next/server';
import { container } from '@/lib/container';
import { resolveTenantContext } from '@/lib/session';

export async function POST(request: Request) {
  const ctx = await resolveTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (ctx.role === 'maid') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const branchId = String(formData.get('branchId') ?? ctx.branchId ?? '').trim();
    const targetModule = String(formData.get('module') ?? 'docs').trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File is required.' }, { status: 400 });
    }
    if (!branchId) {
      return NextResponse.json({ error: 'branchId is required.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);

    const result =
      targetModule === 'finance'
        ? await container.finance.uploadReceiptPhoto(ctx, {
            branchId,
            buffer,
            contentType: file.type || 'image/webp',
          })
        : targetModule === 'branch'
          ? await container.org.uploadBranchPhoto(ctx, {
              branchId,
              buffer,
              contentType: file.type || 'image/webp',
            })
          : await container.docs.uploadDocumentFile(ctx, {
              branchId,
              buffer,
              contentType: file.type || 'application/octet-stream',
            });

    if (result.isErr()) {
      const status =
        result.error.code === 'FORBIDDEN'
          ? 403
          : result.error.code === 'VALIDATION_ERROR'
            ? 400
            : 502;
      return NextResponse.json({ error: result.error.message }, { status });
    }

    return NextResponse.json({ fileKey: result.value.fileKey }, { status: 200 });
  } catch {
    return NextResponse.json({ error: 'Failed to process file upload.' }, { status: 500 });
  }
}
