import { NotificationType, Prisma } from '@prisma/client';
import { NOTIFICATION_TYPE_LABELS } from './notification.labels';
import { NotificationEntity } from './notification.repository';

export interface NotificationResponse {
  id: string;
  type: NotificationType;
  typeLabel: string;
  title: string;
  body: string;
  data: Prisma.JsonValue | null;
  read: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface NotificationPageResponse {
  items: NotificationResponse[];
  meta: { total: number; page: number; limit: number; pages: number };
  unreadCount: number;
}

export class NotificationPresenter {
  static toResponse(notification: NotificationEntity): NotificationResponse {
    return {
      id: notification.id,
      type: notification.type,
      typeLabel: NOTIFICATION_TYPE_LABELS[notification.type],
      title: notification.title,
      body: notification.body,
      data: notification.data ?? null,
      read: notification.readAt !== null,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    };
  }

  static manyToResponse(notifications: NotificationEntity[]): NotificationResponse[] {
    return notifications.map(NotificationPresenter.toResponse);
  }
}
