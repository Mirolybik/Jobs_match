import { Injectable } from '@nestjs/common';
import { ApplicationStatus, NotificationType, Role } from '@prisma/client';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/domain.error';
import { PageMeta, PaginationQueryDto, toPage } from '../../common/dto/pagination.dto';
import { ApplicationRepository } from '../applications/application.repository';
import { AuditService } from '../audit/audit.service';
import { CandidateRepository } from '../candidates/candidate.repository';
import { CompanyRepository } from '../companies/company.repository';
import { NotificationService } from '../notifications/notification.service';
import { CreateReviewDto } from './dto/review.dto';
import { ReviewRepository } from './review.repository';
import {
  ReviewPresenter,
  ReviewResponse,
  ReviewSummary,
} from './review.presenter';

export interface ReviewListResponse {
  items: ReviewResponse[];
  meta: PageMeta;
  summary: ReviewSummary;
}

@Injectable()
export class ReviewService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly applications: ApplicationRepository,
    private readonly candidates: CandidateRepository,
    private readonly companies: CompanyRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async create(
    userId: string,
    role: Role,
    applicationId: string,
    dto: CreateReviewDto,
  ): Promise<ReviewResponse> {
    if (role !== Role.CANDIDATE && role !== Role.EMPLOYER) {
      throw new ForbiddenError('Отзыв может оставить только участник работы');
    }

    const application = await this.applications.findById(applicationId);
    if (!application) {
      throw new NotFoundError('Отклик не найден');
    }

    const isCandidate = application.candidate.userId === userId;
    const isEmployer = application.vacancy.company.ownerId === userId;
    if (!isCandidate && !isEmployer) {
      throw new ForbiddenError('Отзыв может оставить только участник отклика');
    }
    if (role === Role.CANDIDATE && !isCandidate) {
      throw new ForbiddenError('Нельзя оставить отзыв от имени другого соискателя');
    }
    if (role === Role.EMPLOYER && !isEmployer) {
      throw new ForbiddenError('Нельзя оставить отзыв от имени другой компании');
    }
    if (application.status !== ApplicationStatus.COMPLETED) {
      throw new BusinessRuleError(
        'Отзыв доступен только после завершения работы',
        'REVIEW_NOT_ALLOWED',
      );
    }
    if (await this.reviews.findExisting(applicationId, userId)) {
      throw new ConflictError('Вы уже оставили отзыв по этому отклику');
    }

    const review = await this.reviews.create({
      applicationId,
      authorId: userId,
      authorRole: role,
      targetUserId: isCandidate
        ? application.vacancy.company.ownerId
        : application.candidate.userId,
      companyId: isCandidate ? application.vacancy.companyId : null,
      candidateId: isCandidate ? null : application.candidateId,
      rating: dto.rating,
      comment: dto.comment?.trim() || null,
    });

    await this.notifications.notify({
      userId: review.targetUserId,
      type: NotificationType.REVIEW,
      title: 'Новый отзыв',
      body: `${dto.rating} из 5 — ${dto.comment?.trim() || 'без комментария'}`,
      data: { reviewId: review.id, applicationId },
    });

    await this.audit.record({
      action: 'REVIEW_CREATED',
      entityType: 'Review',
      entityId: review.id,
      actorId: userId,
      actorRole: role,
      metadata: { applicationId, rating: dto.rating },
    });

    return ReviewPresenter.toResponse(review);
  }

  async listForApplication(
    userId: string,
    role: Role,
    applicationId: string,
  ): Promise<{ items: ReviewResponse[] }> {
    const application = await this.applications.findById(applicationId);
    if (!application) {
      throw new NotFoundError('Отклик не найден');
    }

    const allowed =
      role === Role.ADMIN ||
      application.candidate.userId === userId ||
      application.vacancy.company.ownerId === userId;
    if (!allowed) {
      throw new ForbiddenError('Нет доступа к отзывам по этому отклику');
    }

    return {
      items: ReviewPresenter.manyToResponse(
        await this.reviews.findByApplication(applicationId),
      ),
    };
  }

  async listForCompany(
    companyId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResponse> {
    if (!(await this.companies.findById(companyId))) {
      throw new NotFoundError('Компания не найдена');
    }
    return this.companyPage(companyId, query);
  }

  async listForCandidate(
    candidateId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResponse> {
    if (!(await this.candidates.findById(candidateId))) {
      throw new NotFoundError('Соискатель не найден');
    }
    return this.candidatePage(candidateId, query);
  }

  async listForMyCompany(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResponse> {
    const company = await this.requireCompany(userId);
    return this.companyPage(company.id, query);
  }

  async listForMeCandidate(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResponse> {
    const candidate = await this.candidates.findByUserId(userId);
    if (!candidate) {
      throw new NotFoundError('Профиль соискателя не найден');
    }
    return this.candidatePage(candidate.id, query);
  }

  private async companyPage(
    companyId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResponse> {
    const [{ items, total }, summary] = await Promise.all([
      this.reviews.findByCompany(companyId, query.skip, query.limit),
      this.reviews.summaryForCompany(companyId),
    ]);

    return this.page(items, total, query, summary);
  }

  private async candidatePage(
    candidateId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResponse> {
    const [{ items, total }, summary] = await Promise.all([
      this.reviews.findByCandidate(candidateId, query.skip, query.limit),
      this.reviews.summaryForCandidate(candidateId),
    ]);

    return this.page(items, total, query, summary);
  }

  private page(
    items: Parameters<typeof ReviewPresenter.manyToResponse>[0],
    total: number,
    query: PaginationQueryDto,
    summary: ReviewSummary,
  ): ReviewListResponse {
    const page = toPage(ReviewPresenter.manyToResponse(items), total, query);
    return { items: page.items, meta: page.meta, summary };
  }

  private async requireCompany(userId: string) {
    const company = await this.companies.findByOwnerId(userId);
    if (!company) {
      throw new NotFoundError('Компания не найдена');
    }
    return company;
  }
}
