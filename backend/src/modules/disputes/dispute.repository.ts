import { Injectable } from '@nestjs/common';
import { DisputeStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export const DISPUTE_INCLUDE = {
  application: {
    select: {
      id: true,
      status: true,
      candidateId: true,
      vacancyId: true,
      candidate: { select: { id: true, fullName: true, userId: true } },
      vacancy: {
        select: {
          id: true,
          title: true,
          companyId: true,
          company: { select: { id: true, name: true, ownerId: true } },
        },
      },
    },
  },
  initiator: { select: { id: true, email: true, role: true } },
  resolver: { select: { id: true, email: true, role: true } },
  _count: { select: { messages: true } },
} satisfies Prisma.DisputeInclude;

export const DISPUTE_MESSAGE_INCLUDE = {
  author: { select: { id: true, email: true, role: true } },
} satisfies Prisma.DisputeMessageInclude;

export type DisputeEntity = Prisma.DisputeGetPayload<{ include: typeof DISPUTE_INCLUDE }>;
export type DisputeMessageEntity = Prisma.DisputeMessageGetPayload<{
  include: typeof DISPUTE_MESSAGE_INCLUDE;
}>;

export interface CreateDisputeInput {
  applicationId: string;
  initiatorId: string;
  initiatorRole: Role;
  reason: string;
  description: string;
}

@Injectable()
export class DisputeRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateDisputeInput): Promise<DisputeEntity> {
    return this.prisma.dispute.create({
      data: {
        applicationId: input.applicationId,
        initiatorId: input.initiatorId,
        initiatorRole: input.initiatorRole,
        reason: input.reason,
        description: input.description,
      },
      include: DISPUTE_INCLUDE,
    });
  }

  findById(id: string): Promise<DisputeEntity | null> {
    return this.prisma.dispute.findUnique({ where: { id }, include: DISPUTE_INCLUDE });
  }

  findActiveByApplication(applicationId: string): Promise<DisputeEntity | null> {
    return this.prisma.dispute.findFirst({
      where: {
        applicationId,
        status: { in: [DisputeStatus.OPEN, DisputeStatus.IN_REVIEW] },
      },
      include: DISPUTE_INCLUDE,
    });
  }

  async findForUser(
    userId: string,
    status: DisputeStatus | undefined,
    skip: number,
    take: number,
  ): Promise<{ items: DisputeEntity[]; total: number }> {
    const where: Prisma.DisputeWhereInput = {
      ...(status ? { status } : {}),
      application: {
        OR: [
          { candidate: { userId } },
          { vacancy: { company: { ownerId: userId } } },
        ],
      },
    };

    return this.paginate(where, skip, take);
  }

  async findAll(
    status: DisputeStatus | undefined,
    skip: number,
    take: number,
  ): Promise<{ items: DisputeEntity[]; total: number }> {
    return this.paginate(status ? { status } : {}, skip, take);
  }

  update(
    id: string,
    input: {
      status: DisputeStatus;
      resolutionComment?: string | null;
      resolvedInFavorOf?: 'CANDIDATE' | 'EMPLOYER' | 'NONE' | null;
      resolverId?: string | null;
      resolvedAt?: Date | null;
    },
  ): Promise<DisputeEntity> {
    return this.prisma.dispute.update({
      where: { id },
      data: {
        status: input.status,
        resolutionComment: input.resolutionComment ?? null,
        resolvedInFavorOf: input.resolvedInFavorOf ?? null,
        resolverId: input.resolverId ?? null,
        resolvedAt: input.resolvedAt ?? null,
      },
      include: DISPUTE_INCLUDE,
    });
  }

  findMessages(
    disputeId: string,
    includeInternal: boolean,
  ): Promise<DisputeMessageEntity[]> {
    return this.prisma.disputeMessage.findMany({
      where: {
        disputeId,
        ...(includeInternal ? {} : { isInternal: false }),
      },
      include: DISPUTE_MESSAGE_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  createMessage(input: {
    disputeId: string;
    authorId: string;
    authorRole: Role;
    body: string;
    isInternal: boolean;
  }): Promise<DisputeMessageEntity> {
    return this.prisma.disputeMessage.create({
      data: input,
      include: DISPUTE_MESSAGE_INCLUDE,
    });
  }

  private async paginate(
    where: Prisma.DisputeWhereInput,
    skip: number,
    take: number,
  ): Promise<{ items: DisputeEntity[]; total: number }> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.dispute.findMany({
        where,
        include: DISPUTE_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.dispute.count({ where }),
    ]);

    return { items, total };
  }
}
