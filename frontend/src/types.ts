export type Role = 'CANDIDATE' | 'EMPLOYER' | 'ADMIN';
export type VacancyStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'REMOVED';
export type ApplicationStatus = 'PENDING' | 'INVITED' | 'COMPLETED' | 'REJECTED' | 'WITHDRAWN';
export interface Slot {
  dayOfWeek: number;
  start: string;
  end: string;
  day?: string;
}
export interface Candidate {
  id: string;
  fullName: string;
  phone: string | null;
  city: string;
  about: string | null;
  minHourlyRate: number | null;
  availability: Slot[];
}
export interface Company {
  id: string;
  name: string;
  city: string;
  address: string;
  description: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  verificationStatus?: 'NOT_SUBMITTED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  isVerified?: boolean;
  verifiedAt?: string | null;
}
export interface User {
  id: string;
  email: string;
  role: Role;
  status: 'ACTIVE' | 'BLOCKED';
  createdAt: string;
  candidateProfile: Candidate | null;
  company: Company | null;
}
export interface Tokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}
export interface Session {
  user: User;
  tokens: Tokens;
}
export interface Page<T> {
  items: T[];
  meta: { total: number; page: number; limit: number; pages: number };
}
export interface Match {
  status: 'MATCHED' | 'MISMATCHED' | 'NO_AVAILABILITY';
  matched: boolean;
  reasons: string[];
  warnings: string[];
  weeklyMinutes: number;
  weeklyHours: number;
  hourlyRate: number;
  estimatedWeeklyPay: number;
  days: {
    dayOfWeek: number;
    day: string;
    matched: boolean;
    vacancyIntervals: Slot[];
    availabilityIntervals: Slot[];
    missingIntervals: Slot[];
  }[];
}
export interface Vacancy {
  id: string;
  title: string;
  description: string;
  city: string;
  address: string;
  hourlyRate: number;
  responseDeadlineHours: number;
  status: VacancyStatus;
  company: Company;
  schedule: Slot[];
  weeklyHours: number;
  estimatedWeeklyPay: number;
  applicationCount?: number;
  match?: Match;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface Snapshot {
  hourlyRate: number;
  city: string;
  address: string;
  deadlineHours: number;
  takenAt: string;
  weeklyHours: number;
  estimatedWeeklyPay: number;
  schedule: Slot[];
}
export interface HistoryEntry {
  id: string;
  status: ApplicationStatus;
  statusLabel: string;
  previousStatus: string | null;
  previousStatusLabel: string | null;
  comment: string | null;
  actor: { id: string; email: string; role: Role } | null;
  createdAt: string;
}
export interface Application {
  id: string;
  status: ApplicationStatus;
  statusLabel: string;
  responseOverdue: boolean;
  createdAt: string;
  deadlineAt: string;
  decidedAt: string | null;
  snapshot: Snapshot;
  vacancy: Pick<Vacancy, 'id' | 'title' | 'city' | 'address' | 'hourlyRate' | 'status' | 'company'>;
  candidate?: Candidate & { email: string };
  match?: Match;
  history?: HistoryEntry[];
  canWithdraw?: boolean;
  canDecide?: boolean;
  canComplete?: boolean;
  canReview?: boolean;
  completedAt?: string | null;
}
export interface Complaint {
  id: string;
  reason: string;
  comment: string | null;
  status: 'OPEN' | 'RESOLVED' | 'REJECTED';
  statusLabel: string;
  resolutionComment: string | null;
  createdAt: string;
  resolvedAt: string | null;
  author: { id: string; email: string; role: Role };
  vacancy: { id: string; title: string; company: { id: string; name: string } } | null;
  application: { id: string; status: string; vacancyId: string; candidateId: string } | null;
}
export interface AdminUser extends Omit<User, 'candidateProfile' | 'company'> {
  candidateProfile: { id: string; fullName: string; city: string } | null;
  company: { id: string; name: string; city: string; status: string } | null;
}
export interface AdminCompany extends Company {
  createdAt: string;
  owner: { id: string; email: string; status: string };
  vacancyCount: number;
}
export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actor: { id: string; email: string; role: Role } | null;
  actorRole: string | null;
  metadata: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}
