import { isRole, type Role } from './roles';

export const SESSION_COOKIE = 'motoflow_session';

export type Session = {
  token: string;
  userId: string;
  name: string;
  email: string;
  roles: Role[];
  expiresAt: number;
};

type JwtPayload = {
  sub?: string;
  name?: string;
  email?: string;
  role?: string | string[];
  exp?: number;
};

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function decodeSession(token: string, now: number): Session | null {
  const payloadSegment = token.split('.')[1];
  if (!payloadSegment) {
    return null;
  }

  let payload: JwtPayload;
  try {
    payload = JSON.parse(decodeBase64Url(payloadSegment)) as JwtPayload;
  } catch {
    return null;
  }

  const expiresAt = (payload.exp ?? 0) * 1000;
  if (!payload.sub || expiresAt <= now) {
    return null;
  }

  const rawRoles = Array.isArray(payload.role) ? payload.role : payload.role ? [payload.role] : [];
  return {
    token,
    userId: payload.sub,
    name: payload.name ?? '',
    email: payload.email ?? '',
    roles: rawRoles.filter(isRole),
    expiresAt,
  };
}
