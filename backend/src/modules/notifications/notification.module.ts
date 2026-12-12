import { Global, Module } from '@nestjs/common';
import { MatchingModule } from '../matching/matching.module';
import { NotificationController } from './notification.controller';
import { NotificationRepository } from './notification.repository';
import { NotificationService } from './notification.service';

/**
 * Модуль глобальный: уведомления создаются из откликов, чата, отзывов,
 * верификации и споров без циклических импортов.
 */
@Global()
@Module({
  imports: [MatchingModule],
  controllers: [NotificationController],
  providers: [NotificationService, NotificationRepository],
  exports: [NotificationService],
})
export class NotificationsModule {}
