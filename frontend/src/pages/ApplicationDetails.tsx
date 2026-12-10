import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  MapPin,
  Calendar,
  ExternalLink,
  Clock,
  Trash2,
  ArrowRightCircle,
  History,
  CheckCircle2,
  Bell,
  Plus,
  Sparkles,
  Mail,
} from 'lucide-react';
import {
  Application,
  ApplicationHistory,
  ApplicationStatus,
  CreateReminderRequest,
  DetectedEmail,
  Reminder,
} from '../types';
import { trackerService } from '../services/trackerService';
import { StatusBadge } from '../components/applications/StatusBadge';
import { StatusTransitionModal } from '../components/applications/StatusTransitionModal';
import { DeleteConfirmModal } from '../components/applications/DeleteConfirmModal';
import { CreateReminderModal } from '../components/reminders/CreateReminderModal';
import { AiFollowUpModal } from '../components/applications/AiFollowUpModal';
import { PageSpinner } from '../components/ui';
import { formatDate, formatDateTime, isOverdue } from '../utils/dateUtils';

export const ApplicationDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [application, setApplication] = useState<Application | null>(null);
  const [history, setHistory] = useState<ApplicationHistory[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [gmailMessages, setGmailMessages] = useState<DetectedEmail[]>([]);
  const [isGmailLoading, setIsGmailLoading] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [isTransitionOpen, setIsTransitionOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [isAiFollowUpOpen, setIsAiFollowUpOpen] = useState(false);

  const loadGmailMessages = async (appId: string) => {
    try {
      setIsGmailLoading(true);
      setGmailError('');
      const msgs = await trackerService.getApplicationGmailMessages(appId);
      setGmailMessages(msgs);
    } catch (err: any) {
      setGmailError(err?.response?.data?.message || 'Unable to load related Gmail messages.');
    } finally {
      setIsGmailLoading(false);
    }
  };

  const loadData = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setError('');
      const [app, historyList, reminderList] = await Promise.all([
        trackerService.getApplicationById(id),
        trackerService.getApplicationHistory(id),
        trackerService.getRemindersForApplication(id),
      ]);
      setApplication(app);
      setHistory(historyList);
      setReminders(reminderList);
      await loadGmailMessages(id);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load application details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const handleGmailUpdated = () => {
      loadGmailMessages(id);
    };
    window.addEventListener('gmail:updated', handleGmailUpdated);
    return () => {
      window.removeEventListener('gmail:updated', handleGmailUpdated);
    };
  }, [id]);

  const handleStatusChange = async (
    appId: string,
    newStatus: ApplicationStatus,
    notes?: string
  ) => {
    await trackerService.updateStatus(appId, { newStatus, notes });
    window.dispatchEvent(new Event('applications:updated'));
    loadData();
  };

  const handleDelete = async (appId: string, reason: string) => {
    await trackerService.deleteApplication(appId, reason);
    window.dispatchEvent(new Event('applications:updated'));
    navigate('/applications');
  };

  const handleCreateReminder = async (data: CreateReminderRequest) => {
    await trackerService.createReminder(data);
    setIsReminderModalOpen(false);
    if (id) {
      const updated = await trackerService.getRemindersForApplication(id);
      setReminders(updated);
    }
  };

  const handleToggleReminderComplete = async (reminderId: string) => {
    await trackerService.toggleReminderComplete(reminderId);
    if (id) {
      const updated = await trackerService.getRemindersForApplication(id);
      setReminders(updated);
    }
  };

  if (isLoading) {
    return <PageSpinner label="Loading application details..." />;
  }

  if (error || !application) {
    return (
      <div className="bg-surface p-8 rounded-2xl border border-line shadow-card text-center max-w-lg mx-auto">
        <h3 className="text-lg font-bold text-ink mb-2">Application Not Found</h3>
        <p className="text-sm text-muted mb-4">
          {error || 'Could not find the requested application.'}
        </p>
        <Link
          to="/applications"
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-on-primary rounded-xl text-sm font-medium hover:bg-brand-700 transition shadow-card"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Applications</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Top Action Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/applications"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Back to Applications</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsAiFollowUpOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-brand-200 bg-surface text-brand-600 hover:bg-brand-50 text-sm font-medium transition-all active:scale-[0.98] shadow-card"
            title="Draft an outreach email to the recruiter"
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Email Drafter</span>
          </button>
          <button
            type="button"
            onClick={() => setIsTransitionOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-on-primary text-sm font-medium transition-all active:scale-[0.98] shadow-card"
          >
            <ArrowRightCircle className="w-4 h-4" />
            <span>Update Stage</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-surface text-status-rejected hover:bg-error-container/40 hover:border-status-rejected/40 text-sm font-medium transition-all active:scale-[0.98]"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete</span>
          </button>
        </div>
      </header>

      {/* 2. Hero Application Header Card */}
      <section className="bg-surface border border-line rounded-xl shadow-card p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-xl bg-brand-50 border border-brand-200 text-brand-600 flex items-center justify-center text-display shrink-0">
              {application.companyName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-display text-ink truncate">{application.companyName}</h1>
              <p className="text-sm text-muted mt-0.5 truncate">{application.jobRole}</p>
            </div>
          </div>

          <div className="shrink-0">
            <StatusBadge
              status={application.status}
              isInteractive
              onStatusChange={(newStatus) =>
                handleStatusChange(application.id, newStatus, `Stage updated to ${newStatus}`)
              }
            />
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 py-5 border-y border-line">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted uppercase tracking-wider">Job Type</div>
            <div className="flex items-center gap-2 text-sm font-medium text-ink">
              <Briefcase className="w-4 h-4 text-muted shrink-0" />
              <span>
                {application.jobType ? application.jobType.replace('_', ' ') : 'INTERNSHIP'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted uppercase tracking-wider">Location</div>
            <div className="flex items-center gap-2 text-sm font-medium text-ink">
              <MapPin className="w-4 h-4 text-muted shrink-0" />
              <span>{application.location || 'Remote / Unspecified'}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted uppercase tracking-wider">
              Applied Date
            </div>
            <div className="flex items-center gap-2 text-sm font-medium text-ink">
              <Calendar className="w-4 h-4 text-muted shrink-0" />
              <span>{formatDate(application.appliedDate)}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted uppercase tracking-wider">Deadline</div>
            <div
              className={`flex items-center gap-2 text-sm font-medium ${isOverdue(application.deadline) ? 'text-status-rejected' : 'text-ink'
                }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{formatDate(application.deadline)}</span>
            </div>
          </div>
        </div>

        {/* Links & Application Notes */}
        {(application.jobUrl || application.notes) && (
          <div className="space-y-4">
            {application.jobUrl && (
              <div className="space-y-1">
                <div className="text-xs font-medium text-muted uppercase tracking-wider">
                  Job Posting URL
                </div>
                <a
                  href={application.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-brand-600 hover:underline inline-flex items-center gap-1.5 break-all"
                >
                  <span>{application.jobUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            )}

            {application.notes && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-muted uppercase tracking-wider">
                  Application Notes
                </div>
                <div className="p-4 rounded-xl bg-surface-container-low border border-line text-sm text-ink leading-relaxed whitespace-pre-wrap">
                  {application.notes}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Asymmetric Two-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main Column: Application Timeline & Status History */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-xl shadow-card p-6 space-y-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-line">
            <History className="w-5 h-5 text-brand-600 shrink-0" />
            <h2 className="text-title text-ink">Application Timeline & Status History</h2>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-muted">No status changes recorded yet.</p>
          ) : (
            <div className="relative pl-6 space-y-6">
              <div className="absolute left-[7px] top-2 bottom-2 w-px bg-line" />
              {history.map((record, index) => (
                <div key={record.id || index} className="relative">
                  <span className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full bg-brand-600 ring-4 ring-brand-50" />
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {record.oldStatus && (
                          <>
                            <span className="text-xs font-semibold text-muted">
                              {record.oldStatus.replace('_', ' ')}
                            </span>
                            <span className="text-subtle text-xs">→</span>
                          </>
                        )}
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-600 text-xs font-semibold border border-brand-200">
                          {record.newStatus ? record.newStatus.replace('_', ' ') : 'DELETED'}
                        </span>
                      </div>
                      <span className="text-xs text-muted">
                        {formatDateTime(record.changedAt)}
                      </span>
                    </div>

                    {record.notes && (
                      <div className="p-3.5 rounded-xl bg-surface-container-low border border-line text-sm text-ink">
                        {record.notes}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Application Reminders & Alerts */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-xl shadow-card p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-line gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-5 h-5 text-brand-600 shrink-0" />
              <h2 className="text-title text-ink leading-snug">Application Reminders & Alerts</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsReminderModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-container-low text-brand-600 text-xs font-medium transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Reminder</span>
            </button>
          </div>

          {reminders.length === 0 ? (
            <p className="text-sm text-muted">
              No specific reminders scheduled for this application. Click &quot;Add Reminder&quot; to set one.
            </p>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className={`p-4 rounded-xl border border-line bg-surface-container-low/60 space-y-3 transition-all ${r.completed ? 'opacity-65' : ''
                    }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-brand-50 text-brand-600 text-[11px] font-semibold">
                      {r.reminderType}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleReminderComplete(r.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${r.completed
                        ? 'bg-emerald-50 text-status-offer border-emerald-200'
                        : 'bg-surface border-line text-ink hover:bg-brand-50 hover:border-brand-200 hover:text-brand-600'
                        }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{r.completed ? 'Completed' : 'Mark Done'}</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    <p
                      className={`text-sm font-medium ${r.completed ? 'line-through text-muted' : 'text-ink'
                        }`}
                    >
                      {r.title}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-muted">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatDateTime(r.reminderDate)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 4. Related Gmail Messages */}
      <section className="bg-surface border border-line rounded-xl shadow-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-brand-600 shrink-0" />
            <h2 className="text-title text-ink">Related Gmail Messages</h2>
          </div>
          <Link
            to="/gmail"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-container-low text-brand-600 text-xs font-medium transition-colors"
          >
            <span>Open Gmail Sync</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isGmailLoading ? (
          <p className="text-sm text-muted">Loading related Gmail messages...</p>
        ) : gmailError ? (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-700">
            <span>{gmailError}</span>
            {id && (
              <button
                type="button"
                onClick={() => loadGmailMessages(id)}
                className="font-semibold underline shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        ) : gmailMessages.length === 0 ? (
          <p className="text-sm text-muted">
            No Gmail messages linked to this application yet. Approve or link detected emails in Gmail Sync to track email updates here.
          </p>
        ) : (
          <div className="space-y-3">
            {gmailMessages.map((msg) => (
              <div
                key={msg.id}
                className="p-4 rounded-xl bg-surface-container-low/70 border border-line space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-brand-50 text-brand-600 text-[11px] font-semibold">
                      {msg.eventType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-muted">{formatDateTime(msg.emailDate)}</span>
                  </div>
                  {msg.gmailThreadId && /^[A-Za-z0-9_-]+$/.test(msg.gmailThreadId) ? (
                    <a
                      href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(msg.gmailThreadId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline shrink-0"
                    >
                      <span>Open in Gmail</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-subtle">Thread link unavailable</span>
                  )}
                </div>
                <p className="text-sm font-semibold text-ink">{msg.subject || '(No Subject)'}</p>
                <p className="text-xs text-muted">From: {msg.fromEmail}</p>
                {msg.snippet && (
                  <p className="text-xs text-muted leading-relaxed pt-1 border-t border-line/60">
                    {msg.snippet}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      <StatusTransitionModal
        application={application}
        isOpen={isTransitionOpen}
        onClose={() => setIsTransitionOpen(false)}
        onSubmit={handleStatusChange}
      />

      <DeleteConfirmModal
        application={application}
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
      />

      <CreateReminderModal
        isOpen={isReminderModalOpen}
        onClose={() => setIsReminderModalOpen(false)}
        onSubmit={handleCreateReminder}
        preselectedApplicationId={application.id}
      />

      <AiFollowUpModal
        isOpen={isAiFollowUpOpen}
        onClose={() => setIsAiFollowUpOpen(false)}
        application={application}
      />
    </div>
  );
};
