import { Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ReviewSummary } from './review.presenter';

export const REVIEW_INCLUDE = {
  author: {
    select: {
      id: true,
      role: true,
      email: true,
      candidateProfile: { select: { fullName: true } },
      company: { select: { name: true } },
    },
  },
  company: { select: { id: true, name: true } },
  candidate: { select: { id: true, fullName: true } },
} satisfies Prisma.ReviewInclude;

export type ReviewEntity = Prisma.ReviewGetPayload<{ include: typeof REVIEW_INCLUDE }>;

export interface CreateReviewInput {
  applicationId: string;
  authorId: string;
  authorRole: Role;
  targetUserId: string;
  companyId?: string | null;
  candidateId?: string | null;
  rating: number;
  comment?: string | null;
}

@Injectable()
export class ReviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateReviewInput): Promise<ReviewEntity> {
    return this.prisma.review.create({
      data: {
        applicationId: input.applicationId,
        authorId: input.authorId,
        authorRole: input.authorRole,
        targetUserId: input.targetUserId,
        companyId: input.companyId ?? null,
        candidateId: input.candidateId ?? null,
        rating: input.rating,
        comment: input.comment ?? null,
      },
      include: REVIEW_INCLUDE,
    });
  }

  findExisting(applicationId: string, authorId: string): Promise<ReviewEntity | null> {
    return this.prisma.review.findUnique({
      where: { applicationId_authorId: { applicationId, authorId } },
      include: REVIEW_INCLUDE,
    });
  }

  findByApplication(applicationId: string): Promise<ReviewEntity[]> {
    return this.prisma.review.findMany({
      where: { applicationId },
      include: REVIEW_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  findByCompany(
    companyId: string,
    skip: number,
    take: number,
  ): Promise<{ items: ReviewEntity[]; total: number }> {
    return this.paginate({ companyId }, skip, take);
  }

  findByCandidate(
    candidateId: string,
    skip: number,
    take: number,
  ): Promise<{ items: ReviewEntity[]; total: number }> {
    return this.paginate({ candidateId }, skip, take);
  }

  findByTargetUser(
    targetUserId: string,
    skip: number,
    take: number,
  ): Promise<{ items: ReviewEntity[]; total: number }> {
    return this.paginate({ targetUserId }, skip, take);
  }

  summaryForCompany(companyId: string): Promise<ReviewSummary> {
    return this.summary({ companyId });
  }

  summaryForCandidate(candidateId: string): Promise<ReviewSummary> {
    return this.summary({ candidateId });
  }

  private async paginate(
    where: Prisma.ReviewWhereInput,
    skip: number,
    take: number,
  ): Promise<{ items: ReviewEntity[]; total: number }> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        include: REVIEW_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.review.count({ where }),
    ]);

    return { items, total };
  }

  private async summary(where: Prisma.ReviewWhereInput): Promise<ReviewSummary> {
    const [aggregate, groups] = await this.prisma.$transaction([
      this.prisma.review.aggregate({
        where,
        _avg: { rating: true },
        _count: { _all: true },
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where,
        _count: { _all: true },
      }),
    ]);

    const distribution: ReviewSummary['distribution'] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const group of groups) {
      const rating = group.rating as 1 | 2 | 3 | 4 | 5;
      if (rating >= 1 && rating <= 5) {
        distribution[rating] = group._count._all;
      }
    }

    return {
      averageRating:
        aggregate._avg.rating === null ? null : Math.round(aggregate._avg.rating * 10) / 10,
      count: aggregate._count._all,
      distribution,
    };
  }
}
