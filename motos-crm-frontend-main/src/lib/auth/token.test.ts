import { describe, expect, it } from 'vitest';
import { decodeSession } from './token';

function tokenWith(payload: object) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'RS256' })}.${encode(payload)}.signature`;
}

describe('decodeSession', () => {
  const now = Date.UTC(2026, 10, 8, 12);
  const exp = Math.floor(now / 1000) + 3600;

  it('reads the user, the known roles and the expiration from the token', () => {
    const session = decodeSession(
      tokenWith({
        sub: 'u1',
        name: 'Rosa Quispe Méndez',
        email: 'jefe@motoflow.local',
        role: ['WorkshopManager', 'Otro'],
        exp,
      }),
      now,
    );

    expect(session).toMatchObject({
      userId: 'u1',
      name: 'Rosa Quispe Méndez',
      roles: ['WorkshopManager'],
    });
    expect(session?.expiresAt).toBe(exp * 1000);
  });

  it('accepts a single role as a string', () => {
    expect(decodeSession(tokenWith({ sub: 'u1', role: 'Admin', exp }), now)?.roles).toEqual([
      'Admin',
    ]);
  });

  it('rejects expired or malformed tokens', () => {
    expect(
      decodeSession(tokenWith({ sub: 'u1', role: 'Admin', exp: Math.floor(now / 1000) - 1 }), now),
    ).toBeNull();
    expect(decodeSession('not-a-token', now)).toBeNull();
  });
});
