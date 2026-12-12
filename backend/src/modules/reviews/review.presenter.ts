import { Role } from '@prisma/client';
import { ReviewEntity } from './review.repository';

export interface ReviewSummary {
  averageRating: number | null;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface ReviewAuthorResponse {
  id: string;
  role: Role;
  displayName: string;
}

export interface ReviewTargetResponse {
  type: 'COMPANY' | 'CANDIDATE';
  id: string;
  displayName: string;
}

export interface ReviewResponse {
  id: string;
  applicationId: string;
  rating: number;
  comment: string | null;
  authorRole: Role;
  author: ReviewAuthorResponse;
  target: ReviewTargetResponse;
  createdAt: Date;
}

export class ReviewPresenter {
  static toResponse(review: ReviewEntity): ReviewResponse {
    return {
      id: review.id,
      applicationId: review.applicationId,
      rating: review.rating,
      comment: review.comment,
      authorRole: review.authorRole,
      author: {
        id: review.author.id,
        role: review.author.role,
        displayName: ReviewPresenter.authorName(review),
      },
      target: review.company
        ? {
            type: 'COMPANY',
            id: review.company.id,
            displayName: review.company.name,
          }
        : {
            type: 'CANDIDATE',
            id: review.candidate?.id ?? review.targetUserId,
            displayName: review.candidate?.fullName ?? 'Соискатель',
          },
      createdAt: review.createdAt,
    };
  }

  static manyToResponse(reviews: ReviewEntity[]): ReviewResponse[] {
    return reviews.map(ReviewPresenter.toResponse);
  }

  /** В публичных отзывах имя соискателя сокращается до «Имя Ф.». */
  private static authorName(review: ReviewEntity): string {
    if (review.author.role === Role.EMPLOYER) {
      return review.author.company?.name ?? 'Работодатель';
    }
    if (review.author.role === Role.CANDIDATE) {
      return ReviewPresenter.maskName(review.author.candidateProfile?.fullName ?? 'Соискатель');
    }
    return 'Администратор';
  }

  private static maskName(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) {
      return parts[0] ?? 'Соискатель';
    }
    return `${parts[0]} ${parts[parts.length - 1][0]}.`;
  }
}
