import { Injectable } from '@nestjs/common';
import { Prisma, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export const VERIFICATION_INCLUDE = {
  company: {
    select: {
      id: true,
      name: true,
      city: true,
      address: true,
      status: true,
      verificationStatus: true,
      owner: { select: { id: true, email: true } },
    },
  },
  reviewer: { select: { id: true, email: true } },
} satisfies Prisma.CompanyVerificationInclude;

export type VerificationEntity = Prisma.CompanyVerificationGetPayload<{
  include: typeof VERIFICATION_INCLUDE;
}>;

export interface CreateVerificationInput {
  companyId: string;
  inn?: string | null;
  ogrn?: string | null;
  contactName: string;
  contactPhone: string;
  comment?: string | null;
}

@Injectable()
export class VerificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateVerificationInput): Promise<VerificationEntity> {
    return this.prisma.companyVerification.create({
      data: {
        companyId: input.companyId,
        inn: input.inn ?? null,
        ogrn: input.ogrn ?? null,
        contactName: input.contactName,
        contactPhone: input.contactPhone,
        comment: input.comment ?? null,
      },
      include: VERIFICATION_INCLUDE,
    });
  }

  findById(id: string): Promise<VerificationEntity | null> {
    return this.prisma.companyVerification.findUnique({
      where: { id },
      include: VERIFICATION_INCLUDE,
    });
  }

  findLatestByCompany(companyId: string): Promise<VerificationEntity | null> {
    return this.prisma.companyVerification.findFirst({
      where: { companyId },
      include: VERIFICATION_INCLUDE,
      orderBy: { submittedAt: 'desc' },
    });
  }

  findPendingByCompany(companyId: string): Promise<VerificationEntity | null> {
    return this.prisma.companyVerification.findFirst({
      where: { companyId, status: VerificationStatus.PENDING },
      include: VERIFICATION_INCLUDE,
      orderBy: { submittedAt: 'desc' },
    });
  }

  async findMany(
    filters: { status?: VerificationStatus },
    skip: number,
    take: number,
  ): Promise<{ items: VerificationEntity[]; total: number }> {
    const where: Prisma.CompanyVerificationWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.companyVerification.findMany({
        where,
        include: VERIFICATION_INCLUDE,
        orderBy: { submittedAt: 'asc' },
        skip,
        take,
      }),
      this.prisma.companyVerification.count({ where }),
    ]);

    return { items, total };
  }

  updateStatus(
    id: string,
    status: VerificationStatus,
    reviewerId: string,
    adminComment: string | null,
  ): Promise<VerificationEntity> {
    return this.prisma.companyVerification.update({
      where: { id },
      data: {
        status,
        reviewerId,
        adminComment,
        reviewedAt: new Date(),
      },
      include: VERIFICATION_INCLUDE,
    });
  }
}
