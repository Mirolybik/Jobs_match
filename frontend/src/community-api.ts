import { api, patch, post, query } from './api.ts';
import type { Application, ApplicationStatus, Company, Page, Role, Vacancy } from './types.ts';

export type VerificationStatus = 'NOT_SUBMITTED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
export type DisputeStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';
export interface Review {
  id: string;
  applicationId: string;
  rating: number;
  comment: string | null;
  authorRole: Role;
  author: { id: string; role: Role; displayName: string };
  target: { type: 'COMPANY' | 'CANDIDATE'; id: string; displayName: string };
  createdAt: string;
}
export interface ReviewsPage extends Page<Review> {
  summary: {
    averageRating: number | null;
    count: number;
    distribution: Record<string, number>;
  };
}
export interface ChatMessage {
  id: string;
  conversationId: string;
  body: string;
  mine: boolean;
  read: boolean;
  readAt: string | null;
  sender: { id: string; role: Role };
  createdAt: string;
}
export interface Conversation {
  id: string;
  applicationId: string;
  applicationStatus: ApplicationStatus;
  vacancy: { id: string; title: string };
  counterpart: { id: string; role: Role; name: string; email: string | null };
  lastMessage: ChatMessage | null;
  unreadCount: number;
  lastMessageAt: string;
  createdAt: string;
}
export interface Notification {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}
export interface NotificationPage extends Page<Notification> {
  unreadCount: number;
}
export interface EarningsItem {
  id: string;
  source: 'APPLICATION' | 'MANUAL';
  applicationId: string | null;
  date: string;
  dayOfWeek: number;
  day: string;
  start: string | null;
  end: string | null;
  minutes: number;
  hourlyRate: number | null;
  amount: number;
  status: 'PLANNED' | 'RECEIVED';
  statusLabel: string;
  note: string | null;
  vacancy: { id: string; title: string } | null;
  company: { id: string; name: string } | null;
}
export interface Earnings {
  period: { from: string; to: string; days: number };
  summary: {
    plannedAmount: number;
    receivedAmount: number;
    totalAmount: number;
    totalMinutes: number;
    plannedCount: number;
    receivedCount: number;
  };
  byDay: {
    date: string;
    day: string;
    totalAmount: number;
    items: EarningsItem[];
  }[];
  items: EarningsItem[];
}
export interface EarningsInput {
  workDate: string;
  start?: string;
  end?: string;
  minutes?: number;
  hourlyRate?: number;
  amount?: number;
  note?: string;
  status: 'PLANNED' | 'RECEIVED';
}
export interface Verification {
  id: string;
  status: VerificationStatus;
  statusLabel: string;
  company: Company & { owner: { id: string; email: string } };
  inn: string | null;
  ogrn: string | null;
  contactName: string;
  contactPhone: string;
  comment: string | null;
  adminComment: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewer: { id: string; email: string } | null;
}
export interface VerificationOverview {
  companyId: string;
  status: VerificationStatus;
  statusLabel: string;
  verifiedAt: string | null;
  canSubmit: boolean;
  lastRequest: Verification | null;
}
export interface Dispute {
  id: string;
  applicationId: string;
  reason: string;
  description: string;
  status: DisputeStatus;
  statusLabel: string;
  resolutionComment: string | null;
  resolvedInFavorOf: 'CANDIDATE' | 'EMPLOYER' | 'NONE' | null;
  initiator: { id: string; email: string; role: Role };
  resolver: { id: string; email: string } | null;
  application: {
    id: string;
    status: ApplicationStatus;
    vacancy: {
      id: string;
      title: string;
      company: { id: string; name: string };
    };
    candidate: { id: string; fullName: string };
  };
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}
export interface DisputeMessage {
  id: string;
  body: string;
  isInternal: boolean;
  authorRole: Role;
  author: { id: string; email: string; role: Role };
  createdAt: string;
}
const id = encodeURIComponent;
export const community = {
  favoriteIds: (signal?: AbortSignal) =>
    api<{ vacancyIds: string[] }>('/favorites/ids', { signal }),
  favorites: (page: number, signal?: AbortSignal) =>
    api<Page<Vacancy>>('/favorites' + query({ page, limit: 12 }), { signal }),
  favorite: (vacancyId: string, value: boolean) =>
    api<{ vacancyId: string; favorited: boolean }>(`/vacancies/${id(vacancyId)}/favorite`, {
      method: value ? 'POST' : 'DELETE',
    }),
  earnings: (from: string, to: string, signal?: AbortSignal) =>
    api<Earnings>('/candidates/me/earnings' + query({ from, to }), { signal }),
  saveEarnings: (value: EarningsInput, entryId?: string) =>
    entryId
      ? patch<EarningsItem>(`/candidates/me/earnings/${id(entryId)}`, value)
      : post<EarningsItem>('/candidates/me/earnings', value),
  deleteEarnings: (entryId: string) =>
    api(`/candidates/me/earnings/${id(entryId)}`, { method: 'DELETE' }),
  inbox: (status: string, page: number, signal?: AbortSignal) =>
    api<Page<Application>>('/applications/inbox' + query({ status, page, limit: 20 }), { signal }),
  openConversation: (applicationId: string) =>
    post<Conversation>(`/applications/${id(applicationId)}/conversation`),
  conversations: (page: number, signal?: AbortSignal) =>
    api<Page<Conversation>>('/conversations' + query({ page, limit: 20 }), {
      signal,
    }),
  conversation: (conversationId: string, signal?: AbortSignal) =>
    api<Conversation>(`/conversations/${id(conversationId)}`, { signal }),
  messages: (conversationId: string, page = 1, signal?: AbortSignal) =>
    api<Page<ChatMessage>>(
      `/conversations/${id(conversationId)}/messages` + query({ page, limit: 50 }),
      { signal },
    ),
  sendMessage: (conversationId: string, body: string) =>
    post<ChatMessage>(`/conversations/${id(conversationId)}/messages`, {
      body: body.trim(),
    }),
  readConversation: (conversationId: string) => post(`/conversations/${id(conversationId)}/read`),
  notifications: (page: number, unreadOnly: boolean, signal?: AbortSignal) =>
    api<NotificationPage>('/notifications' + query({ page, limit: 20, unreadOnly }), { signal }),
  readNotification: (notificationId: string) => post(`/notifications/${id(notificationId)}/read`),
  readAllNotifications: () => post('/notifications/read-all'),
  deleteNotification: (notificationId: string) =>
    api(`/notifications/${id(notificationId)}`, { method: 'DELETE' }),
  reviews: (path: string, page: number, signal?: AbortSignal) =>
    api<ReviewsPage>(path + query({ page, limit: 10 }), { signal }),
  applicationReviews: (applicationId: string, signal?: AbortSignal) =>
    api<{ items: Review[] }>(`/applications/${id(applicationId)}/reviews`, {
      signal,
    }),
  review: (applicationId: string, rating: number, comment: string) =>
    post<Review>(`/applications/${id(applicationId)}/reviews`, {
      rating,
      ...(comment.trim() ? { comment: comment.trim() } : {}),
    }),
  verification: (signal?: AbortSignal) =>
    api<VerificationOverview>('/companies/me/verification', { signal }),
  submitVerification: (value: {
    contactName: string;
    contactPhone: string;
    inn?: string;
    ogrn?: string;
    comment?: string;
  }) => post<Verification>('/companies/me/verification', value),
  verifications: (status: string, page: number, signal?: AbortSignal) =>
    api<Page<Verification>>('/admin/verifications' + query({ status, page, limit: 20 }), {
      signal,
    }),
  verificationDetails: (verificationId: string, signal?: AbortSignal) =>
    api<Verification>(`/admin/verifications/${id(verificationId)}`, { signal }),
  decideVerification: (
    verificationId: string,
    status: 'VERIFIED' | 'REJECTED',
    adminComment: string,
  ) =>
    patch<Verification>(`/admin/verifications/${id(verificationId)}`, {
      status,
      ...(adminComment.trim() ? { adminComment: adminComment.trim() } : {}),
    }),
  disputes: (admin: boolean, status: string, page: number, signal?: AbortSignal) =>
    api<Page<Dispute>>(
      (admin ? '/admin/disputes' : '/disputes/me') + query({ status, page, limit: 20 }),
      { signal },
    ),
  dispute: (admin: boolean, disputeId: string, signal?: AbortSignal) =>
    api<Dispute>(`${admin ? '/admin' : ''}/disputes/${id(disputeId)}`, {
      signal,
    }),
  disputeMessages: (admin: boolean, disputeId: string, signal?: AbortSignal) =>
    api<{ items: DisputeMessage[] }>(
      `${admin ? '/admin' : ''}/disputes/${id(disputeId)}/messages`,
      { signal },
    ),
  createDispute: (applicationId: string, reason: string, description: string) =>
    post<Dispute>('/disputes', {
      applicationId,
      reason: reason.trim(),
      description: description.trim(),
    }),
  disputeMessage: (admin: boolean, disputeId: string, body: string, isInternal: boolean) =>
    post<DisputeMessage>(`${admin ? '/admin' : ''}/disputes/${id(disputeId)}/messages`, {
      body: body.trim(),
      ...(admin ? { isInternal } : {}),
    }),
  decideDispute: (
    disputeId: string,
    value: {
      status: 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';
      resolutionComment?: string;
      resolvedInFavorOf?: 'CANDIDATE' | 'EMPLOYER' | 'NONE';
    },
  ) => patch<Dispute>(`/admin/disputes/${id(disputeId)}`, value),
};

export function notificationTarget(n: Notification, role: Role): string | null {
  const d = n.data || {};
  const link = (key: string, prefix: string) =>
    typeof d[key] === 'string' && d[key] ? prefix + id(d[key] as string) : null;
  switch (n.type) {
    case 'MESSAGE':
      return role === 'ADMIN' ? null : link('conversationId', '/messages/');
    case 'VACANCY_MATCH':
      return role === 'CANDIDATE' ? link('vacancyId', '/vacancies/') : null;
    case 'APPLICATION_STATUS':
    case 'REVIEW':
      return link('applicationId', '/activity/applications/');
    case 'VERIFICATION':
      return role === 'ADMIN' ? link('verificationId', '/admin/verifications/') : '/verification';
    case 'DISPUTE':
      return link('disputeId', role === 'ADMIN' ? '/admin/disputes/' : '/disputes/');
    default:
      return null;
  }
}
export function mergeMessages<T extends { id: string; createdAt: string }>(...groups: T[][]): T[] {
  const items = new Map<string, T>();
  for (const group of groups) for (const item of group) items.set(item.id, item);
  return [...items.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}
export function weekRange(input = new Date()): { from: string; to: string } {
  const day = new Date(input.getFullYear(), input.getMonth(), input.getDate(), 12);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const format = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const from = format(day);
  day.setDate(day.getDate() + 6);
  return { from, to: format(day) };
}
