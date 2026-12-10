export type ApplicationStatus =
  | 'SAVED'
  | 'APPLIED'
  | 'ONLINE_ASSESSMENT'
  | 'INTERVIEW'
  | 'OFFER'
  | 'REJECTED'
  | 'WITHDRAWN';

export type JobType = 'INTERNSHIP' | 'FULL_TIME' | 'PART_TIME';

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  type: string;
  expiresIn: number;
  user: User;
}

export interface Application {
  id: string;
  userId: number;
  companyName: string;
  jobRole: string;
  jobType?: JobType;
  jobUrl?: string;
  location?: string;
  appliedDate?: string;
  deadline?: string;
  status: ApplicationStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationHistory {
  id: string;
  applicationId: string;
  userId: number;
  oldStatus?: ApplicationStatus;
  newStatus?: ApplicationStatus;
  notes?: string;
  companyName?: string;
  jobRole?: string;
  changedAt: string;
}

export interface CreateApplicationRequest {
  companyName: string;
  jobRole: string;
  jobType?: JobType;
  jobUrl?: string;
  location?: string;
  appliedDate?: string;
  deadline?: string;
  status?: ApplicationStatus;
  notes?: string;
}

export interface UpdateApplicationRequest {
  companyName: string;
  jobRole: string;
  jobType?: JobType;
  jobUrl?: string;
  location?: string;
  appliedDate?: string;
  deadline?: string;
  status?: ApplicationStatus;
  notes?: string;
}

export interface UpdateStatusRequest {
  newStatus: ApplicationStatus;
  notes?: string;
}

export interface DeleteApplicationRequest {
  reason: string;
}

export interface OverviewStats {
  totalApplications: number;
  inProgress: number;
  interviews: number;
  offers: number;
}

export interface StatusDistribution {
  status: ApplicationStatus;
  count: number;
  percentage: number;
}

export interface MonthlyTrend {
  month: string;
  year: number;
  yearMonth: string;
  count: number;
}

export interface ConversionRates {
  applied: number;
  assessment: number;
  interview: number;
  offer: number;
  assessmentRate: number;
  interviewRate: number;
  offerRate: number;
  overallRate: number;
}

export type ReminderType = 'DEADLINE' | 'ASSESSMENT' | 'INTERVIEW' | 'FOLLOW_UP' | 'CUSTOM';

export interface Reminder {
  id: string;
  userId: number;
  applicationId?: string;
  companyName?: string;
  jobRole?: string;
  title: string;
  notes?: string;
  reminderType: ReminderType;
  reminderDate: string;
  completed: boolean;
  notified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReminderRequest {
  applicationId?: string;
  title: string;
  notes?: string;
  reminderType: ReminderType;
  reminderDate: string; // ISO-8601 UTC
}

export interface Notification {
  id: string;
  userId: number;
  reminderId?: string;
  applicationId?: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface JobParseRequest {
  text: string;
}

export interface JobParseResponse {
  companyName?: string;
  jobRole?: string;
  jobType?: JobType;
  location?: string;
  skills: string[];
  deadline?: string;
  summaryNotes?: string;
  fallback: boolean;
  message?: string;
}

export interface FollowUpRequest {
  applicationId: string;
  tone?: 'FORMAL' | 'CASUAL' | 'ENTHUSIASTIC';
  contextNotes?: string;
}

export interface FollowUpResponse {
  subject: string;
  body: string;
  fallback: boolean;
}

export type GmailConnectionStatus = 'CONNECTED' | 'REAUTH_REQUIRED' | 'DISCONNECTED';

export type EmailEventType =
  | 'APPLICATION_CONFIRMATION'
  | 'ASSESSMENT'
  | 'INTERVIEW'
  | 'OFFER'
  | 'REJECTION';

export type EmailReviewStatus = 'PENDING' | 'APPROVED' | 'DISMISSED';

export interface GmailConnectionResponse {
  configured: boolean;
  connected: boolean;
  status: GmailConnectionStatus;
  gmailAddress?: string;
  lastSyncedAt?: string;
  pendingCount: number;
  statusMessage?: string;
}

export interface GmailSyncResultResponse {
  fetchedMessages: number;
  skippedDuplicates: number;
  ignoredNonJob: number;
  newlyDetected: number;
  totalPending: number;
  syncedAt: string;
  message: string;
}

export interface DetectedEmail {
  id: string;
  gmailMessageId: string;
  gmailThreadId?: string;
  fromEmail: string;
  subject: string;
  emailDate: string;
  snippet?: string;
  eventType: EmailEventType;
  suggestedStatus: ApplicationStatus;
  confidence?: number;
  companyName?: string;
  jobRole?: string;
  extractedDeadline?: string;
  summaryNotes?: string;
  reviewStatus: EmailReviewStatus;
  matchedApplicationId?: string;
  matchedApplicationSummary?: string;
  linkedApplicationId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApproveEmailRequest {
  action: 'CREATE_NEW' | 'UPDATE_EXISTING';
  targetApplicationId?: string;
  companyName?: string;
  jobRole?: string;
  status?: ApplicationStatus;
  deadline?: string;
  notes?: string;
  allowDuplicate?: boolean;
}

export interface ApproveEmailResponse {
  detection: DetectedEmail;
  application: Application;
  message: string;
}
