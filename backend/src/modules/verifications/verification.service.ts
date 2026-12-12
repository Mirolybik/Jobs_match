import { Injectable } from '@nestjs/common';
import { NotificationType, Role, VerificationStatus } from '@prisma/client';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/domain.error';
import { Page, toPage } from '../../common/dto/pagination.dto';
import { CompanyRepository } from '../companies/company.repository';
import { CompanyService } from '../companies/company.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import {
  ReviewVerificationDto,
  SubmitVerificationDto,
  VerificationQueryDto,
} from './dto/verification.dto';
import { VerificationRepository } from './verification.repository';
import {
  VerificationOverviewResponse,
  VerificationPresenter,
  VerificationRequestResponse,
} from './verification.presenter';

@Injectable()
export class VerificationService {
  constructor(
    private readonly verifications: VerificationRepository,
    private readonly companies: CompanyService,
    private readonly companyRepository: CompanyRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async getMine(userId: string): Promise<VerificationOverviewResponse> {
    const company = await this.companies.requireByOwner(userId);
    const lastRequest = await this.verifications.findLatestByCompany(company.id);
    return VerificationPresenter.toOverview(company, lastRequest);
  }

  async submit(
    userId: string,
    dto: SubmitVerificationDto,
  ): Promise<VerificationRequestResponse> {
    const company = await this.companies.requireByOwner(userId);

    if (company.verificationStatus === VerificationStatus.PENDING) {
      throw new ConflictError('Заявка на верификацию уже на рассмотрении');
    }
    if (company.verificationStatus === VerificationStatus.VERIFIED) {
      throw new ConflictError('Компания уже верифицирована');
    }

    const verification = await this.verifications.create({
      companyId: company.id,
      inn: dto.inn ?? null,
      ogrn: dto.ogrn ?? null,
      contactName: dto.contactName.trim(),
      contactPhone: dto.contactPhone.trim(),
      comment: dto.comment?.trim() || null,
    });

    await this.companyRepository.updateVerificationStatus(
      company.id,
      VerificationStatus.PENDING,
      null,
    );

    await this.notifications.notifyAdmins({
      type: NotificationType.VERIFICATION,
      title: 'Новая заявка на верификацию',
      body: `${company.name}, ${company.city}`,
      data: { verificationId: verification.id, companyId: company.id },
    });

    await this.audit.record({
      action: 'COMPANY_VERIFICATION_SUBMITTED',
      entityType: 'CompanyVerification',
      entityId: verification.id,
      actorId: userId,
      actorRole: Role.EMPLOYER,
      metadata: { companyId: company.id },
    });

    return VerificationPresenter.toResponse(verification);
  }

  async list(query: VerificationQueryDto): Promise<Page<VerificationRequestResponse>> {
    const { items, total } = await this.verifications.findMany(
      { status: query.status },
      query.skip,
      query.limit,
    );
    return toPage(VerificationPresenter.manyToResponse(items), total, query);
  }

  async getById(id: string): Promise<VerificationRequestResponse> {
    return VerificationPresenter.toResponse(await this.requireById(id));
  }

  async review(
    adminId: string,
    id: string,
    dto: ReviewVerificationDto,
  ): Promise<VerificationRequestResponse> {
    const verification = await this.requireById(id);
    if (verification.status !== VerificationStatus.PENDING) {
      throw new ConflictError('Заявка уже рассмотрена');
    }

    const adminComment = dto.adminComment?.trim() || null;
    if (dto.status === VerificationStatus.REJECTED && !adminComment) {
      throw new ValidationError('Укажите причину отклонения заявки');
    }

    const updated = await this.verifications.updateStatus(
      id,
      dto.status,
      adminId,
      adminComment,
    );

    await this.companyRepository.updateVerificationStatus(
      verification.companyId,
      dto.status,
      dto.status === VerificationStatus.VERIFIED ? new Date() : null,
    );

    await this.notifications.notify({
      userId: verification.company.owner.id,
      type: NotificationType.VERIFICATION,
      title:
        dto.status === VerificationStatus.VERIFIED
          ? 'Компания верифицирована'
          : 'Заявка на верификацию отклонена',
      body: adminComment ?? 'Статус верификации компании обновлён.',
      data: { verificationId: id, companyId: verification.companyId },
    });

    await this.audit.record({
      action:
        dto.status === VerificationStatus.VERIFIED
          ? 'COMPANY_VERIFIED'
          : 'COMPANY_VERIFICATION_REJECTED',
      entityType: 'CompanyVerification',
      entityId: id,
      actorId: adminId,
      actorRole: Role.ADMIN,
      metadata: { companyId: verification.companyId, adminComment },
    });

    return VerificationPresenter.toResponse(updated);
  }

  private async requireById(id: string) {
    const verification = await this.verifications.findById(id);
    if (!verification) {
      throw new NotFoundError('Заявка на верификацию не найдена');
    }
    return verification;
  }
}
