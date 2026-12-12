import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export const CONVERSATION_INCLUDE = {
  application: {
    select: {
      id: true,
      status: true,
      vacancy: { select: { id: true, title: true } },
    },
  },
  candidate: {
    select: {
      id: true,
      fullName: true,
      userId: true,
      user: { select: { email: true } },
    },
  },
  company: {
    select: {
      id: true,
      name: true,
      ownerId: true,
      owner: { select: { email: true } },
    },
  },
  messages: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    include: { sender: { select: { id: true, role: true } } },
  },
} satisfies Prisma.ConversationInclude;

export const MESSAGE_INCLUDE = {
  sender: { select: { id: true, role: true } },
} satisfies Prisma.MessageInclude;

export type ConversationEntity = Prisma.ConversationGetPayload<{
  include: typeof CONVERSATION_INCLUDE;
}>;

export type MessageEntity = Prisma.MessageGetPayload<{ include: typeof MESSAGE_INCLUDE }>;

@Injectable()
export class ChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByApplicationId(applicationId: string): Promise<ConversationEntity | null> {
    return this.prisma.conversation.findUnique({
      where: { applicationId },
      include: CONVERSATION_INCLUDE,
    });
  }

  open(applicationId: string, candidateId: string, companyId: string): Promise<ConversationEntity> {
    return this.prisma.conversation.upsert({
      where: { applicationId },
      update: {},
      create: { applicationId, candidateId, companyId },
      include: CONVERSATION_INCLUDE,
    });
  }

  findById(id: string): Promise<ConversationEntity | null> {
    return this.prisma.conversation.findUnique({
      where: { id },
      include: CONVERSATION_INCLUDE,
    });
  }

  async findByCandidate(
    candidateId: string,
    skip: number,
    take: number,
  ): Promise<{ items: ConversationEntity[]; total: number }> {
    return this.paginate({ candidateId }, skip, take);
  }

  async findByCompany(
    companyId: string,
    skip: number,
    take: number,
  ): Promise<{ items: ConversationEntity[]; total: number }> {
    return this.paginate({ companyId }, skip, take);
  }

  private async paginate(
    where: Prisma.ConversationWhereInput,
    skip: number,
    take: number,
  ): Promise<{ items: ConversationEntity[]; total: number }> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.conversation.findMany({
        where,
        include: CONVERSATION_INCLUDE,
        orderBy: { lastMessageAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.conversation.count({ where }),
    ]);

    return { items, total };
  }

  unreadByConversation(
    conversationIds: string[],
    viewerId: string,
  ): Promise<Map<string, number>> {
    if (conversationIds.length === 0) {
      return Promise.resolve(new Map());
    }

    return this.prisma.message
      .groupBy({
        by: ['conversationId'],
        where: {
          conversationId: { in: conversationIds },
          senderId: { not: viewerId },
          readAt: null,
        },
        _count: { _all: true },
      })
      .then(
        (rows) =>
          new Map(rows.map((row) => [row.conversationId, row._count._all] as const)),
      );
  }

  createMessage(conversationId: string, senderId: string, body: string): Promise<MessageEntity> {
    return this.prisma.$transaction(async (transaction) => {
      const message = await transaction.message.create({
        data: { conversationId, senderId, body },
        include: MESSAGE_INCLUDE,
      });

      await transaction.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: message.createdAt },
      });

      return message;
    });
  }

  async findMessages(
    conversationId: string,
    skip: number,
    take: number,
  ): Promise<{ items: MessageEntity[]; total: number }> {
    const where: Prisma.MessageWhereInput = { conversationId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where,
        include: MESSAGE_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.message.count({ where }),
    ]);

    return { items, total };
  }

  markRead(conversationId: string, viewerId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: viewerId }, readAt: null },
      data: { readAt: new Date() },
    });
  }

  countUnreadForCandidate(candidateId: string, viewerId: string): Promise<number> {
    return this.prisma.message.count({
      where: {
        readAt: null,
        senderId: { not: viewerId },
        conversation: { candidateId },
      },
    });
  }

  countUnreadForCompany(companyId: string, viewerId: string): Promise<number> {
    return this.prisma.message.count({
      where: {
        readAt: null,
        senderId: { not: viewerId },
        conversation: { companyId },
      },
    });
  }
}
