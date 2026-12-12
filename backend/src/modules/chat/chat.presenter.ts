import { ApplicationStatus, Role } from '@prisma/client';
import { ConversationEntity, MessageEntity } from './chat.repository';

export interface ChatCounterpart {
  id: string;
  role: Role;
  name: string;
  email: string | null;
}

export interface ChatMessageResponse {
  id: string;
  conversationId: string;
  body: string;
  mine: boolean;
  read: boolean;
  readAt: Date | null;
  sender: { id: string; role: Role };
  createdAt: Date;
}

export interface ConversationResponse {
  id: string;
  applicationId: string;
  applicationStatus: ApplicationStatus;
  vacancy: { id: string; title: string };
  counterpart: ChatCounterpart;
  lastMessage: ChatMessageResponse | null;
  unreadCount: number;
  lastMessageAt: Date;
  createdAt: Date;
}

export class ChatPresenter {
  static message(
    message: MessageEntity,
    viewerId: string,
    conversationId: string,
  ): ChatMessageResponse {
    return {
      id: message.id,
      conversationId,
      body: message.body,
      mine: message.senderId === viewerId,
      read: message.readAt !== null,
      readAt: message.readAt,
      sender: message.sender,
      createdAt: message.createdAt,
    };
  }

  static conversation(
    conversation: ConversationEntity,
    viewerId: string,
    viewerRole: Role,
    unreadCount: number,
  ): ConversationResponse {
    const last = conversation.messages[0];

    return {
      id: conversation.id,
      applicationId: conversation.applicationId,
      applicationStatus: conversation.application.status,
      vacancy: conversation.application.vacancy,
      counterpart:
        viewerRole === Role.CANDIDATE
          ? {
              id: conversation.company.id,
              role: Role.EMPLOYER,
              name: conversation.company.name,
              email: conversation.company.owner.email,
            }
          : {
              id: conversation.candidate.id,
              role: Role.CANDIDATE,
              name: conversation.candidate.fullName,
              email: conversation.candidate.user.email,
            },
      lastMessage: last ? ChatPresenter.message(last, viewerId, conversation.id) : null,
      unreadCount,
      lastMessageAt: conversation.lastMessageAt,
      createdAt: conversation.createdAt,
    };
  }
}
