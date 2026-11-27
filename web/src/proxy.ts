import { NextResponse, type NextRequest } from 'next/server';
import { decodeSession, SESSION_COOKIE } from '@/lib/auth/token';

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? decodeSession(token, Date.now()) : null;
  const isLogin = request.nextUrl.pathname === '/login';
  const expiredNotice = isLogin && request.nextUrl.searchParams.get('sesion') === 'expirada';

  if (expiredNotice) {
    const response = NextResponse.next();
    if (token) {
      response.cookies.delete(SESSION_COOKIE);
    }
    return response;
  }

  if (!session && !isLogin) {
    const login = new URL('/login', request.url);
    if (request.nextUrl.pathname !== '/') {
      login.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    }
    const response = NextResponse.redirect(login);
    if (token) {
      response.cookies.delete(SESSION_COOKIE);
    }
    return response;
  }

  if (session && isLogin) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
