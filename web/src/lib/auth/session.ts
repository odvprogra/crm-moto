import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hasAnyRole, type Role } from './roles';
import { decodeSession, SESSION_COOKIE, type Session } from './token';

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? decodeSession(token, Date.now()) : null;
}

export async function requireSession(allowed?: readonly Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  if (allowed && !hasAnyRole(session.roles, allowed)) {
    redirect('/?acceso=denegado');
  }

  return session;
}

export async function startSession(token: string): Promise<Session | null> {
  const session = decodeSession(token, Date.now());
  if (!session) {
    return null;
  }

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.SESSION_COOKIE_SECURE !== 'false',
    sameSite: 'lax',
    path: '/',
    expires: new Date(session.expiresAt),
  });
  return session;
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
