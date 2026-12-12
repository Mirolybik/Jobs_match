import { VerificationStatus } from '@prisma/client';
import { VerificationEntity } from './verification.repository';

export const VERIFICATION_STATUS_LABELS: Readonly<Record<VerificationStatus, string>> = {
  [VerificationStatus.NOT_SUBMITTED]: 'Не подана',
  [VerificationStatus.PENDING]: 'На проверке',
  [VerificationStatus.VERIFIED]: 'Подтверждена',
  [VerificationStatus.REJECTED]: 'Отклонена',
};

export interface VerificationRequestResponse {
  id: string;
  status: VerificationStatus;
  statusLabel: string;
  company: {
    id: string;
    name: string;
    city: string;
    address: string;
    status: string;
    verificationStatus: VerificationStatus;
    owner: { id: string; email: string };
  };
  inn: string | null;
  ogrn: string | null;
  contactName: string;
  contactPhone: string;
  comment: string | null;
  adminComment: string | null;
  reviewer: { id: string; email: string } | null;
  submittedAt: Date;
  reviewedAt: Date | null;
}

export interface VerificationOverviewResponse {
  companyId: string;
  status: VerificationStatus;
  statusLabel: string;
  verifiedAt: Date | null;
  canSubmit: boolean;
  lastRequest: VerificationRequestResponse | null;
}

export class VerificationPresenter {
  static toResponse(verification: VerificationEntity): VerificationRequestResponse {
    return {
      id: verification.id,
      status: verification.status,
      statusLabel: VERIFICATION_STATUS_LABELS[verification.status],
      company: verification.company,
      inn: verification.inn,
      ogrn: verification.ogrn,
      contactName: verification.contactName,
      contactPhone: verification.contactPhone,
      comment: verification.comment,
      adminComment: verification.adminComment,
      reviewer: verification.reviewer,
      submittedAt: verification.submittedAt,
      reviewedAt: verification.reviewedAt,
    };
  }

  static manyToResponse(verifications: VerificationEntity[]): VerificationRequestResponse[] {
    return verifications.map(VerificationPresenter.toResponse);
  }

  static toOverview(
    company: { id: string; verificationStatus: VerificationStatus; verifiedAt: Date | null },
    lastRequest: VerificationEntity | null,
  ): VerificationOverviewResponse {
    return {
      companyId: company.id,
      status: company.verificationStatus,
      statusLabel: VERIFICATION_STATUS_LABELS[company.verificationStatus],
      verifiedAt: company.verifiedAt,
      canSubmit:
        company.verificationStatus !== VerificationStatus.PENDING &&
        company.verificationStatus !== VerificationStatus.VERIFIED,
      lastRequest: lastRequest ? VerificationPresenter.toResponse(lastRequest) : null,
    };
  }
}
