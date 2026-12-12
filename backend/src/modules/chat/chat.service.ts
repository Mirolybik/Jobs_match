import { Injectable } from '@nestjs/common';
import { ApplicationStatus, NotificationType, Role } from '@prisma/client';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/domain.error';
import { Page, PaginationQueryDto, toPage } from '../../common/dto/pagination.dto';
import { ApplicationRepository } from '../applications/application.repository';
import { CandidateService } from '../candidates/candidate.service';
import { CompanyService } from '../companies/company.service';
import { NotificationService } from '../notifications/notification.service';
import { ChatPresenter, ChatMessageResponse, ConversationResponse } from './chat.presenter';
import { ChatRepository } from './chat.repository';

const ALLOWED_START_STATUSES: readonly ApplicationStatus[] = [
  ApplicationStatus.PENDING,
  ApplicationStatus.INVITED,
  ApplicationStatus.COMPLETED,
];

@Injectable()
export class ChatService {
  constructor(
    private readonly chat: ChatRepository,
    private readonly applications: ApplicationRepository,
    private readonly candidates: CandidateService,
    private readonly companies: CompanyService,
    private readonly notifications: NotificationService,
  ) {}

  async openForApplication(userId: string, applicationId: string): Promise<ConversationResponse> {
    const application = await this.applications.findById(applicationId);
    if (!application) {
      throw new NotFoundError('Отклик не найден');
    }

    const isCandidate = application.candidate.userId === userId;
    const isEmployer = application.vacancy.company.ownerId === userId;
    if (!isCandidate && !isEmployer) {
      throw new ForbiddenError('Чат доступен только участникам отклика');
    }
    if (!ALLOWED_START_STATUSES.includes(application.status)) {
      throw new ConflictError('Чат по этому отклику недоступен');
    }

    const conversation = await this.chat.open(
      applicationId,
      application.candidateId,
      application.vacancy.companyId,
    );
    const unread = await this.chat.unreadByConversation([conversation.id], userId);

    return ChatPresenter.conversation(
      conversation,
      userId,
      isCandidate ? Role.CANDIDATE : Role.EMPLOYER,
      unread.get(conversation.id) ?? 0,
    );
  }

  async list(
    userId: string,
    role: Role,
    query: PaginationQueryDto,
  ): Promise<Page<ConversationResponse>> {
    const { items, total } = await this.resolveInbox(userId, role, query);
    const unread = await this.chat.unreadByConversation(
      items.map((conversation) => conversation.id),
      userId,
    );

    return toPage(
      items.map((conversation) =>
        ChatPresenter.conversation(
          conversation,
          userId,
          role,
          unread.get(conversation.id) ?? 0,
        ),
      ),
      total,
      query,
    );
  }

  async get(userId: string, role: Role, id: string): Promise<ConversationResponse> {
    const { conversation, viewerRole } = await this.requireParticipant(id, userId, role);
    const unread = await this.chat.unreadByConversation([conversation.id], userId);

    return ChatPresenter.conversation(
      conversation,
      userId,
      viewerRole,
      unread.get(conversation.id) ?? 0,
    );
  }

  async messages(
    userId: string,
    role: Role,
    id: string,
    query: PaginationQueryDto,
  ): Promise<Page<ChatMessageResponse>> {
    await this.requireParticipant(id, userId, role);

    const { items, total } = await this.chat.findMessages(id, query.skip, query.limit);

    return toPage(
      items
        .map((message) => ChatPresenter.message(message, userId, id))
        .reverse(),
      total,
      query,
    );
  }

  async send(
    userId: string,
    role: Role,
    id: string,
    body: string,
  ): Promise<ChatMessageResponse> {
    const { conversation, viewerRole } = await this.requireParticipant(id, userId, role);
    const text = body.trim();
    if (text.length === 0) {
      throw new ValidationError('Сообщение не может быть пустым');
    }

    const message = await this.chat.createMessage(id, userId, text);

    const recipientId =
      viewerRole === Role.CANDIDATE
        ? conversation.company.ownerId
        : conversation.candidate.userId;

    await this.notifications.notify({
      userId: recipientId,
      type: NotificationType.MESSAGE,
      title: 'Новое сообщение',
      body: text.length > 120 ? `${text.slice(0, 120)}…` : text,
      data: { conversationId: conversation.id, applicationId: conversation.applicationId },
    });

    return ChatPresenter.message(message, userId, id);
  }

  async markRead(userId: string, role: Role, id: string): Promise<{ updated: number }> {
    await this.requireParticipant(id, userId, role);
    const result = await this.chat.markRead(id, userId);
    return { updated: result.count };
  }

  async unreadCount(userId: string, role: Role): Promise<{ unreadCount: number }> {
    if (role === Role.CANDIDATE) {
      const candidate = await this.candidates.requireProfile(userId);
      return { unreadCount: await this.chat.countUnreadForCandidate(candidate.id, userId) };
    }
    if (role === Role.EMPLOYER) {
      const company = await this.companies.requireByOwner(userId);
      return { unreadCount: await this.chat.countUnreadForCompany(company.id, userId) };
    }
    return { unreadCount: 0 };
  }

  private async resolveInbox(userId: string, role: Role, query: PaginationQueryDto) {
    if (role === Role.CANDIDATE) {
      const candidate = await this.candidates.requireProfile(userId);
      return this.chat.findByCandidate(candidate.id, query.skip, query.limit);
    }
    if (role === Role.EMPLOYER) {
      const company = await this.companies.requireByOwner(userId);
      return this.chat.findByCompany(company.id, query.skip, query.limit);
    }
    throw new ForbiddenError('Чат доступен соискателям и работодателям');
  }

  private async requireParticipant(id: string, userId: string, role: Role) {
    const conversation = await this.chat.findById(id);
    if (!conversation) {
      throw new NotFoundError('Диалог не найден');
    }

    const isCandidate = conversation.candidate.userId === userId;
    const isEmployer = conversation.company.ownerId === userId;
    if (!isCandidate && !isEmployer) {
      throw new ForbiddenError('Нет доступа к этому диалогу');
    }
    if (role === Role.CANDIDATE && !isCandidate) {
      throw new ForbiddenError('Нет доступа к этому диалогу');
    }
    if (role === Role.EMPLOYER && !isEmployer) {
      throw new ForbiddenError('Нет доступа к этому диалогу');
    }

    return {
      conversation,
      viewerRole: isCandidate ? Role.CANDIDATE : Role.EMPLOYER,
    };
  }
}
