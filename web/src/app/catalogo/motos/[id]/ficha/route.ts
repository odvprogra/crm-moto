import type { NextRequest } from 'next/server';
import { downloadUnitDatasheet } from '@/features/catalog/api';
import { pdfResponse } from '@/features/catalog/datasheet-response';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export async function GET(
  _request: NextRequest,
  context: RouteContext<'/catalogo/motos/[id]/ficha'>,
) {
  await requireSession(PERMISSIONS.catalog);
  const { id } = await context.params;
  return pdfResponse(() => downloadUnitDatasheet(id));
}
