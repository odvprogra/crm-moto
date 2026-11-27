import type { NextRequest } from 'next/server';
import { downloadVersionDatasheet } from '@/features/catalog/api';
import { pdfResponse } from '@/features/catalog/datasheet-response';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export async function GET(
  _request: NextRequest,
  context: RouteContext<'/catalogo/modelos/[id]/versiones/[versionId]/ficha'>,
) {
  await requireSession(PERMISSIONS.catalog);
  const { id, versionId } = await context.params;
  return pdfResponse(() => downloadVersionDatasheet(id, versionId));
}
