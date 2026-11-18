import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function NotFound() {
  return (
    <EmptyState
      title="No encontramos esta página"
      description="Puede que el enlace esté mal escrito o que el registro haya sido eliminado."
      action={<ButtonLink href="/">Ir al panel</ButtonLink>}
    />
  );
}
