export type Notification = {
  id: string;
  channel: 'email' | 'in_app';
  recipientName: string | null;
  recipientEmail: string | null;
  targetRole: string | null;
  subject: string;
  body: string;
  eventType: string;
  status: string;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
  readAt: string | null;
};
