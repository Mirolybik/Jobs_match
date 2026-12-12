import { NotificationType } from '@prisma/client';

export const NOTIFICATION_TYPE_LABELS: Readonly<Record<NotificationType, string>> = {
  [NotificationType.VACANCY_MATCH]: 'Подходящая вакансия',
  [NotificationType.APPLICATION_STATUS]: 'Статус отклика',
  [NotificationType.MESSAGE]: 'Новое сообщение',
  [NotificationType.REVIEW]: 'Новый отзыв',
  [NotificationType.VERIFICATION]: 'Верификация компании',
  [NotificationType.DISPUTE]: 'Спор',
  [NotificationType.SYSTEM]: 'Системное уведомление',
};
