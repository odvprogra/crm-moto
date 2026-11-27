import 'server-only';
import { isApiError } from '@/lib/api/problem-details';

export async function pdfResponse(download: () => Promise<Response>): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await download();
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return new Response(error.problem.detail, {
      status: error.problem.status,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition':
        upstream.headers.get('Content-Disposition') ?? 'inline; filename="ficha-tecnica.pdf"',
      'Cache-Control': 'private, no-store',
    },
  });
}
