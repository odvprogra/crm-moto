'use server';

import type { ActionState } from '@/lib/action-state';
import { runAction } from '@/lib/actions';
import { markNotificationRead } from './api';

export async function markReadAction(notificationId: string): Promise<ActionState> {
  return runAction(() => markNotificationRead(notificationId));
}
