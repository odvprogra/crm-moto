import { unstable_rethrow } from 'next/navigation';
import { CountBadge } from '@/components/ui/count-badge';
import { getSession } from '@/lib/auth/session';
import { countUnreadNotifications } from '../api';

async function unreadCount(): Promise<number> {
  try {
    return await countUnreadNotifications();
  } catch (error) {
    unstable_rethrow(error);
    return 0;
  }
}

export async function UnreadBadge() {
  const session = await getSession();
  if (!session) {
    return null;
  }

  return <CountBadge count={await unreadCount()} label="avisos sin leer" />;
}
