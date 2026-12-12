import { DisputeStatus, DisputeSubject, Role } from '@prisma/client';
import { DisputeEntity, DisputeMessageEntity } from './dispute.repository';

export const DISPUTE_STATUS_LABELS: Readonly<Record<DisputeStatus, string>> = {
  [DisputeStatus.OPEN]: 'Открыт',
  [DisputeStatus.IN_REVIEW]: 'На рассмотрении',
  [DisputeStatus.RESOLVED]: 'Решён',
  [DisputeStatus.REJECTED]: 'Отклонён',
};

export interface DisputeApplicationResponse {
  id: string;
  status: string;
  vacancy: { id: string; title: string; company: { id: string; name: string } };
  candidate: { id: string; fullName: string };
}

export interface DisputeResponse {
  id: string;
  applicationId: string;
  initiatorRole: Role;
  reason: string;
  description: string;
  status: DisputeStatus;
  statusLabel: string;
  resolutionComment: string | null;
  resolvedInFavorOf: DisputeSubject | null;
  initiator: { id: string; email: string; role: Role };
  resolver: { id: string; email: string; role: Role } | null;
  application: DisputeApplicationResponse;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
}

export interface DisputeMessageResponse {
  id: string;
  disputeId: string;
  body: string;
  isInternal: boolean;
  authorRole: Role;
  author: { id: string; email: string; role: Role };
  createdAt: Date;
}

export class DisputePresenter {
  static toResponse(dispute: DisputeEntity): DisputeResponse {
    return {
      id: dispute.id,
      applicationId: dispute.applicationId,
      initiatorRole: dispute.initiatorRole,
      reason: dispute.reason,
      description: dispute.description,
      status: dispute.status,
      statusLabel: DISPUTE_STATUS_LABELS[dispute.status],
      resolutionComment: dispute.resolutionComment,
      resolvedInFavorOf: dispute.resolvedInFavorOf,
      initiator: dispute.initiator,
      resolver: dispute.resolver,
      application: {
        id: dispute.application.id,
        status: dispute.application.status,
        vacancy: {
          id: dispute.application.vacancy.id,
          title: dispute.application.vacancy.title,
          company: {
            id: dispute.application.vacancy.company.id,
            name: dispute.application.vacancy.company.name,
          },
        },
        candidate: {
          id: dispute.application.candidate.id,
          fullName: dispute.application.candidate.fullName,
        },
      },
      messageCount: dispute._count.messages,
      createdAt: dispute.createdAt,
      updatedAt: dispute.updatedAt,
      resolvedAt: dispute.resolvedAt,
    };
  }

  static manyToResponse(disputes: DisputeEntity[]): DisputeResponse[] {
    return disputes.map(DisputePresenter.toResponse);
  }

  static messageToResponse(message: DisputeMessageEntity): DisputeMessageResponse {
    return {
      id: message.id,
      disputeId: message.disputeId,
      body: message.body,
      isInternal: message.isInternal,
      authorRole: message.authorRole,
      author: message.author,
      createdAt: message.createdAt,
    };
  }
}
