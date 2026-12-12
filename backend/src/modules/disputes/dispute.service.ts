import { Injectable } from '@nestjs/common';
import { ApplicationStatus, DisputeStatus, NotificationType, Role } from '@prisma/client';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/domain.error';
import { Page, toPage } from '../../common/dto/pagination.dto';
import { ApplicationRepository } from '../applications/application.repository';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import {
  CreateDisputeDto,
  CreateDisputeMessageDto,
  DisputeQueryDto,
  ResolveDisputeDto,
} from './dto/dispute.dto';
import { DisputeRepository } from './dispute.repository';
import { DisputeEntity } from './dispute.repository';import {
  DISPUTE_STATUS_LABELS,
  DisputeMessageResponse,
  DisputePresenter,
  DisputeResponse,
} from './dispute.presenter';

@Injectable()
export class DisputeService {
  constructor(
    private readonly disputes: DisputeRepository,
    private readonly applications: ApplicationRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async create(userId: string, role: Role, dto: CreateDisputeDto): Promise<DisputeResponse> {
    if (role !== Role.CANDIDATE && role !== Role.EMPLOYER) {
      throw new ForbiddenError('Спор может открыть только участник работы');
    }

    const application = await this.applications.findById(dto.applicationId);
    if (!application) {
      throw new NotFoundError('Отклик не найден');
    }

    const isCandidate = application.candidate.userId === userId;
    const isEmployer = application.vacancy.company.ownerId === userId;
    if (!isCandidate && !isEmployer) {
      throw new ForbiddenError('Спор может открыть только участник отклика');
    }
    if (role === Role.CANDIDATE && !isCandidate) {
      throw new ForbiddenError('Нельзя открыть спор от имени другого соискателя');
    }
    if (role === Role.EMPLOYER && !isEmployer) {
      throw new ForbiddenError('Нельзя открыть спор от имени другой компании');
    }
    if (
      application.status !== ApplicationStatus.INVITED &&
      application.status !== ApplicationStatus.COMPLETED
    ) {
      throw new BusinessRuleError(
        'Спор можно открыть только по принятому отклику',
        'DISPUTE_NOT_ALLOWED',
      );
    }
    if (await this.disputes.findActiveByApplication(dto.applicationId)) {
      throw new ConflictError('По этому отклику уже есть активный спор');
    }

    const dispute = await this.disputes.create({
      applicationId: dto.applicationId,
      initiatorId: userId,
      initiatorRole: role,
      reason: dto.reason.trim(),
      description: dto.description.trim(),
    });

    const counterpartId = isCandidate
      ? application.vacancy.company.ownerId
      : application.candidate.userId;

    await this.notifications.notify({
      userId: counterpartId,
      type: NotificationType.DISPUTE,
      title: 'Открыт спор',
      body: dto.reason.trim(),
      data: { disputeId: dispute.id, applicationId: dto.applicationId },
    });
    await this.notifications.notifyAdmins({
      type: NotificationType.DISPUTE,
      title: 'Новый спор',
      body: `${dto.reason.trim()} — ${application.vacancy.company.name} / ${application.candidate.fullName}`,
      data: { disputeId: dispute.id, applicationId: dto.applicationId },
    });

    await this.audit.record({
      action: 'DISPUTE_CREATED',
      entityType: 'Dispute',
      entityId: dispute.id,
      actorId: userId,
      actorRole: role,
      metadata: { applicationId: dto.applicationId },
    });

    return DisputePresenter.toResponse(dispute);
  }

  async listMine(
    userId: string,
    query: DisputeQueryDto,
  ): Promise<Page<DisputeResponse>> {
    const { items, total } = await this.disputes.findForUser(
      userId,
      query.status,
      query.skip,
      query.limit,
    );
    return toPage(DisputePresenter.manyToResponse(items), total, query);
  }

  async get(userId: string, role: Role, id: string): Promise<DisputeResponse> {
    const dispute = await this.requireById(id);
    this.ensureAccess(dispute, userId, role);
    return DisputePresenter.toResponse(dispute);
  }

  async listMessages(
    userId: string,
    role: Role,
    id: string,
  ): Promise<{ items: DisputeMessageResponse[] }> {
    const dispute = await this.requireById(id);
    this.ensureAccess(dispute, userId, role);

    return {
      items: (
        await this.disputes.findMessages(id, role === Role.ADMIN)
      ).map(DisputePresenter.messageToResponse),
    };
  }

  async addMessage(
    userId: string,
    role: Role,
    id: string,
    dto: CreateDisputeMessageDto,
  ): Promise<DisputeMessageResponse> {
    const dispute = await this.requireById(id);
    this.ensureAccess(dispute, userId, role);

    if (
      dispute.status === DisputeStatus.RESOLVED ||
      dispute.status === DisputeStatus.REJECTED
    ) {
      throw new ConflictError('Спор уже закрыт');
    }

    const isInternal = dto.isInternal === true;
    if (isInternal && role !== Role.ADMIN) {
      throw new ForbiddenError('Внутренние заметки доступны только администратору');
    }

    const message = await this.disputes.createMessage({
      disputeId: id,
      authorId: userId,
      authorRole: role,
      body: dto.body.trim(),
      isInternal,
    });

    if (!isInternal) {
      const parties = this.partyIds(dispute);
      const recipientIds =
        role === Role.ADMIN
          ? [parties.candidateUserId, parties.employerUserId]
          : [partyIdsFor(dispute, userId)];

      await this.notifications.notifyMany(
        recipientIds.filter((recipientId) => recipientId !== userId).map((recipientId) => ({
          userId: recipientId,
          type: NotificationType.DISPUTE,
          title: 'Сообщение по спору',
          body: dto.body.length > 120 ? `${dto.body.slice(0, 120)}…` : dto.body,
          data: { disputeId: id, applicationId: dispute.applicationId },
        })),
      );
    }

    return DisputePresenter.messageToResponse(message);
  }

  async listAdmin(query: DisputeQueryDto): Promise<Page<DisputeResponse>> {
    const { items, total } = await this.disputes.findAll(
      query.status,
      query.skip,
      query.limit,
    );
    return toPage(DisputePresenter.manyToResponse(items), total, query);
  }

  async getAdmin(id: string): Promise<DisputeResponse> {
    return DisputePresenter.toResponse(await this.requireById(id));
  }

  async resolve(
    adminId: string,
    id: string,
    dto: ResolveDisputeDto,
  ): Promise<DisputeResponse> {
    const dispute = await this.requireById(id);
    if (
      dispute.status === DisputeStatus.RESOLVED ||
      dispute.status === DisputeStatus.REJECTED
    ) {
      throw new ConflictError('Спор уже закрыт');
    }

    const resolutionComment = dto.resolutionComment?.trim() || null;
    if (dto.status === DisputeStatus.RESOLVED && !resolutionComment) {
      throw new ValidationError('Для решения спора укажите комментарий');
    }
    if (dto.status === DisputeStatus.RESOLVED && !dto.resolvedInFavorOf) {
      throw new ValidationError('Укажите, в чью пользу решён спор');
    }

    const isFinal =
      dto.status === DisputeStatus.RESOLVED || dto.status === DisputeStatus.REJECTED;

    const updated = await this.disputes.update(id, {
      status: dto.status,
      resolutionComment,
      resolvedInFavorOf: dto.resolvedInFavorOf ?? null,
      resolverId: adminId,
      resolvedAt: isFinal ? new Date() : null,
    });

    if (isFinal) {
      const parties = this.partyIds(dispute);
      await this.notifications.notifyMany(
        [parties.candidateUserId, parties.employerUserId].map((userId) => ({
          userId,
          type: NotificationType.DISPUTE,
          title: `Спор: ${DISPUTE_STATUS_LABELS[dto.status].toLowerCase()}`,
          body: resolutionComment ?? 'Статус спора обновлён.',
          data: { disputeId: id, applicationId: dispute.applicationId },
        })),
      );
    }

    await this.audit.record({
      action: 'DISPUTE_REVIEWED',
      entityType: 'Dispute',
      entityId: id,
      actorId: adminId,
      actorRole: Role.ADMIN,
      metadata: {
        status: dto.status,
        resolvedInFavorOf: dto.resolvedInFavorOf ?? null,
      },
    });

    return DisputePresenter.toResponse(updated);
  }

  private async requireById(id: string) {
    const dispute = await this.disputes.findById(id);
    if (!dispute) {
      throw new NotFoundError('Спор не найден');
    }
    return dispute;
  }

  private ensureAccess(dispute: DisputeEntity, userId: string, role: Role): void {
    if (role === Role.ADMIN) {
      return;
    }
    const parties = this.partyIds(dispute);
    if (userId !== parties.candidateUserId && userId !== parties.employerUserId) {
      throw new ForbiddenError('Нет доступа к этому спору');
    }
  }

  private partyIds(dispute: DisputeEntity): {
    candidateUserId: string;
    employerUserId: string;
  } {
    return {
      candidateUserId: dispute.application.candidate.userId,
      employerUserId: dispute.application.vacancy.company.ownerId,
    };
  }
}

/** Возвращает ID второй стороны спора. */
function partyIdsFor(
  dispute: { application: { candidate: { userId: string }; vacancy: { company: { ownerId: string } } } },
  userId: string,
): string {
  const candidateUserId = dispute.application.candidate.userId;
  const employerUserId = dispute.application.vacancy.company.ownerId;
  return userId === candidateUserId ? employerUserId : candidateUserId;
}
