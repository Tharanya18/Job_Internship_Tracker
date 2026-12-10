import { trackerClient } from './api';
import {
  Application,
  ApplicationHistory,
  ApplicationStatus,
  ApproveEmailRequest,
  ApproveEmailResponse,
  ConversionRates,
  CreateApplicationRequest,
  CreateReminderRequest,
  DetectedEmail,
  EmailReviewStatus,
  FollowUpRequest,
  FollowUpResponse,
  GmailConnectionResponse,
  GmailSyncResultResponse,
  JobParseResponse,
  JobType,
  MonthlyTrend,
  Notification,
  OverviewStats,
  Reminder,
  StatusDistribution,
  UpdateApplicationRequest,
  UpdateStatusRequest,
} from '../types';

export const trackerService = {
  async getApplications(params?: {
    status?: ApplicationStatus;
    jobType?: JobType;
    search?: string;
    page?: number;
    size?: number;
  }): Promise<Application[]> {
    const response = await trackerClient.get<any>('/api/applications', { params });
    // Handle both flexible list and paginated slice
    if (response.data && Array.isArray(response.data)) {
      return response.data;
    }
    if (response.data && Array.isArray(response.data.content)) {
      return response.data.content;
    }
    return [];
  },

  async getApplicationById(id: string): Promise<Application> {
    const response = await trackerClient.get<Application>(`/api/applications/${id}`);
    return response.data;
  },

  async createApplication(request: CreateApplicationRequest): Promise<Application> {
    const response = await trackerClient.post<Application>('/api/applications', request);
    return response.data;
  },

  async updateApplication(id: string, request: UpdateApplicationRequest): Promise<Application> {
    const response = await trackerClient.put<Application>(`/api/applications/${id}`, request);
    return response.data;
  },

  async updateStatus(id: string, request: UpdateStatusRequest): Promise<Application> {
    const response = await trackerClient.patch<Application>(`/api/applications/${id}/status`, request);
    return response.data;
  },

  async deleteApplication(id: string, reason?: string): Promise<void> {
    await trackerClient.delete(`/api/applications/${id}`, {
      data: { reason: reason || 'Deleted by user' },
      params: { reason },
    });
  },

  async getApplicationHistory(id: string): Promise<ApplicationHistory[]> {
    const response = await trackerClient.get<ApplicationHistory[]>(`/api/applications/${id}/history`);
    return response.data;
  },

  async getOverviewStats(): Promise<OverviewStats> {
    const response = await trackerClient.get<OverviewStats>('/api/analytics/overview');
    return response.data;
  },

  async getStatusDistribution(): Promise<StatusDistribution[]> {
    const response = await trackerClient.get<StatusDistribution[]>('/api/analytics/status');
    return response.data;
  },

  async getMonthlyTrends(): Promise<MonthlyTrend[]> {
    const response = await trackerClient.get<MonthlyTrend[]>('/api/analytics/monthly');
    return response.data;
  },

  async getConversionRates(): Promise<ConversionRates> {
    const response = await trackerClient.get<ConversionRates>('/api/analytics/conversion');
    return response.data;
  },

  // Reminders
  async getReminders(completed?: boolean): Promise<Reminder[]> {
    const response = await trackerClient.get<Reminder[]>('/api/reminders', {
      params: completed !== undefined ? { completed } : undefined,
    });
    return response.data;
  },

  async getUpcomingReminders(): Promise<Reminder[]> {
    const response = await trackerClient.get<Reminder[]>('/api/reminders/upcoming');
    return response.data;
  },

  async getRemindersForApplication(applicationId: string): Promise<Reminder[]> {
    const response = await trackerClient.get<Reminder[]>(`/api/reminders/application/${applicationId}`);
    return response.data;
  },

  async createReminder(request: CreateReminderRequest): Promise<Reminder> {
    const response = await trackerClient.post<Reminder>('/api/reminders', request);
    return response.data;
  },

  async toggleReminderComplete(id: string): Promise<Reminder> {
    const response = await trackerClient.patch<Reminder>(`/api/reminders/${id}/complete`);
    return response.data;
  },

  async deleteReminder(id: string): Promise<void> {
    await trackerClient.delete(`/api/reminders/${id}`);
  },

  // Notifications
  async getNotifications(): Promise<Notification[]> {
    const response = await trackerClient.get<Notification[]>('/api/notifications');
    return response.data;
  },

  async getUnreadNotificationCount(): Promise<number> {
    const response = await trackerClient.get<{ unreadCount: number }>('/api/notifications/unread-count');
    return response.data?.unreadCount ?? 0;
  },

  async markNotificationAsRead(id: string): Promise<Notification> {
    const response = await trackerClient.patch<Notification>(`/api/notifications/${id}/read`);
    return response.data;
  },

  async markAllNotificationsAsRead(): Promise<void> {
    await trackerClient.patch('/api/notifications/read-all');
  },

  // AI Integration (Gemini P1)
  async parseJobDescription(text: string): Promise<JobParseResponse> {
    const response = await trackerClient.post<JobParseResponse>('/api/ai/parse-job', { text });
    return response.data;
  },

  async generateFollowUp(request: FollowUpRequest): Promise<FollowUpResponse> {
    const response = await trackerClient.post<FollowUpResponse>('/api/ai/generate-followup', request);
    return response.data;
  },

  // Gmail OAuth, Sync & Approval Workflow
  async getGmailStatus(): Promise<GmailConnectionResponse> {
    const response = await trackerClient.get<GmailConnectionResponse>('/api/gmail/sync/status');
    return response.data;
  },

  async getGmailOAuthUrl(): Promise<{ url: string }> {
    const response = await trackerClient.get<{ url: string }>('/api/gmail/oauth/url');
    return response.data;
  },

  async disconnectGmail(purgePending = true): Promise<GmailConnectionResponse> {
    const response = await trackerClient.delete<GmailConnectionResponse>('/api/gmail/connection', {
      params: { purgePending },
    });
    return response.data;
  },

  async syncGmail(): Promise<GmailSyncResultResponse> {
    const response = await trackerClient.post<GmailSyncResultResponse>('/api/gmail/sync');
    return response.data;
  },

  async getGmailDetections(status?: EmailReviewStatus): Promise<DetectedEmail[]> {
    const response = await trackerClient.get<DetectedEmail[]>('/api/gmail/detections', {
      params: status ? { status } : undefined,
    });
    return response.data;
  },

  async approveGmailDetection(id: string, request: ApproveEmailRequest): Promise<ApproveEmailResponse> {
    const response = await trackerClient.post<ApproveEmailResponse>(`/api/gmail/detections/${id}/approve`, request);
    return response.data;
  },

  async dismissGmailDetection(id: string): Promise<DetectedEmail> {
    const response = await trackerClient.post<DetectedEmail>(`/api/gmail/detections/${id}/dismiss`);
    return response.data;
  },

  async getApplicationGmailMessages(applicationId: string): Promise<DetectedEmail[]> {
    const response = await trackerClient.get<DetectedEmail[]>(`/api/gmail/applications/${applicationId}/messages`);
    return response.data;
  },
};
