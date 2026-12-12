import { Injectable, Logger } from '@nestjs/common';
import { NotificationType, Prisma, Role, UserStatus } from '@prisma/client';
import { NotFoundError } from '../../common/errors/domain.error';
import { PageMeta } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../database/prisma.service';
import { ScheduleMatcher } from '../matching/schedule-matcher.service';
import { ScheduleMapper } from '../matching/schedule.mapper';
import { NotificationQueryDto } from './dto/notification.dto';
import {
  CreateNotificationInput,
  NotificationRepository,
} from './notification.repository';
import {
  NotificationPageResponse,
  NotificationPresenter,
  NotificationResponse,
} from './notification.presenter';

export interface VacancyForNotification {
  id: string;
  title: string;
  city: string;
  hourlyRateKopecks: number;
  company: { name: string; ownerId: string };
  schedule: { dayOfWeek: number; startMinute: number; endMinute: number }[];
}

/**
 * Внутренние уведомления приложения. Ошибка доставки не должна ломать
 * бизнес-операцию, поэтому методы логируют проблему и не выбрасывают её наружу.
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly notifications: NotificationRepository,
    private readonly prisma: PrismaService,
    private readonly matcher: ScheduleMatcher,
  ) {}

  async notify(input: CreateNotificationInput): Promise<void> {
    try {
      await this.notifications.create(input);
    } catch (error) {
      this.logError(error);
    }
  }

  async notifyMany(inputs: CreateNotificationInput[]): Promise<void> {
    try {
      await this.notifications.createMany(inputs);
    } catch (error) {
      this.logError(error);
    }
  }

  /** Служебные уведомления всем активным администраторам. */
  async notifyAdmins(input: Omit<CreateNotificationInput, 'userId'>): Promise<void> {
    try {
      const admins = await this.prisma.user.findMany({
        where: { role: Role.ADMIN, status: UserStatus.ACTIVE },
        select: { id: true },
      });
      await this.notifications.createMany(
        admins.map((admin) => ({ ...input, userId: admin.id })),
      );
    } catch (error) {
      this.logError(error);
    }
  }

  /**
   * После публикации вакансии уведомляет соискателей из того же города,
   * чей график полностью покрывает рабочие часы вакансии.
   */
  async notifyVacancyPublished(vacancy: VacancyForNotification): Promise<void> {
    try {
      const candidates = await this.prisma.candidateProfile.findMany({
        where: {
          user: { status: UserStatus.ACTIVE },
          ...(vacancy.city
            ? { city: { equals: vacancy.city, mode: Prisma.QueryMode.insensitive } }
            : {}),
        },
        include: { availability: true },
        take: 500,
      });

      if (candidates.length === 0) {
        return;
      }

      const vacancySchedule = ScheduleMapper.toDomain(vacancy.schedule);
      if (vacancySchedule.isEmpty) {
        return;
      }

      const matched = candidates.filter((candidate) =>
        this.matcher
          .match(vacancySchedule, ScheduleMapper.toDomain(candidate.availability), {
            hourlyRateKopecks: vacancy.hourlyRateKopecks,
            minHourlyRateKopecks: candidate.minHourlyRateKopecks,
          })
          .matched,
      );

      await this.notifications.createMany(
        matched.map((candidate) => ({
          userId: candidate.userId,
          type: NotificationType.VACANCY_MATCH,
          title: 'Новая вакансия по вашему графику',
          body: `${vacancy.title} — ${vacancy.company.name}, ${vacancy.city}`,
          data: { vacancyId: vacancy.id },
        })),
      );
    } catch (error) {
      this.logError(error);
    }
  }

  async list(userId: string, query: NotificationQueryDto): Promise<NotificationPageResponse> {
    const { items, total } = await this.notifications.findMany(
      userId,
      query.unreadOnly === true,
      query.skip,
      query.limit,
    );

    const meta: PageMeta = {
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit) || 0,
    };

    return {
      items: NotificationPresenter.manyToResponse(items),
      meta,
      unreadCount: await this.notifications.countUnread(userId),
    };
  }

  unreadCount(userId: string): Promise<{ unreadCount: number }> {
    return this.notifications.countUnread(userId).then((unreadCount) => ({ unreadCount }));
  }

  async markRead(userId: string, id: string): Promise<NotificationResponse> {
    const notification = await this.requireOwned(userId, id);
    if (notification.readAt) {
      return NotificationPresenter.toResponse(notification);
    }
    return NotificationPresenter.toResponse(await this.notifications.markRead(id));
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const result = await this.notifications.markAllRead(userId);
    return { updated: result.count };
  }

  async remove(userId: string, id: string): Promise<{ deleted: boolean }> {
    await this.requireOwned(userId, id);
    await this.notifications.remove(id);
    return { deleted: true };
  }

  private async requireOwned(userId: string, id: string) {
    const notification = await this.notifications.findById(id);
    if (!notification || notification.userId !== userId) {
      throw new NotFoundError('Уведомление не найдено');
    }
    return notification;
  }

  private logError(error: unknown): void {
    this.logger.error(
      'Не удалось создать уведомление',
      error instanceof Error ? error.stack : String(error),
    );
  }
}
