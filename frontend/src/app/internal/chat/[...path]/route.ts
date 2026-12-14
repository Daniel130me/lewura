import { cookies } from 'next/headers';

const apiOrigin = process.env.API_ORIGIN ?? 'http://127.0.0.1:4000';

/**
 * Compatibility boundary: legacy chat endpoints authenticate with a Bearer
 * token while the standard API uses the same JWT in an httpOnly cookie. This
 * server-only proxy translates the credential without exposing it to JS.
 */
async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const session = (await cookies()).get('lw_session')?.value;
  if (!session) return Response.json({ error: 'UNAUTHENTICATED', message: 'Sign in to continue' }, { status: 401 });

  const { path } = await context.params;
  const sourceUrl = new URL(request.url);
  const target = `${apiOrigin}/api/chat/${path.map(encodeURIComponent).join('/')}${sourceUrl.search}`;
  const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.text();
  const response = await fetch(target, {
    method: request.method,
    body,
    cache: 'no-store',
    headers: {
      authorization: `Bearer ${session}`,
      accept: request.headers.get('accept') ?? 'application/json',
      ...(request.headers.get('content-type') ? { 'content-type': request.headers.get('content-type')! } : {}),
    },
  });
  return new Response(response.body, {
    status: response.status,
    headers: {
      'content-type': response.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store',
    },
  });
}

export const dynamic = 'force-dynamic';
export const GET = proxy;
export const POST = proxy;
