import type { Metadata } from 'next';
import { loginAction } from '@/features/auth/actions';
import { LoginForm } from '@/features/auth/components/login-form';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Iniciar sesión' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams;
  const expired = single(params.sesion) === 'expirada';

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-4 pt-12 sm:pt-24">
      <p className="text-heading font-semibold">MotoFlow</p>
      <LoginForm
        action={loginAction}
        next={single(params.next)}
        notice={expired ? 'Tu sesión expiró. Vuelve a ingresar.' : undefined}
      />
    </div>
  );
}
