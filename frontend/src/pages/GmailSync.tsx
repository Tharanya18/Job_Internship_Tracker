import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Mail,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  Link2,
  PlusCircle,
  Sparkles,
  Search,
  Unlink,
  Clock,
  Inbox,
} from 'lucide-react';
import {
  Application,
  ApplicationStatus,
  ApproveEmailRequest,
  DetectedEmail,
  EmailEventType,
  EmailReviewStatus,
  GmailConnectionResponse,
} from '../types';
import { trackerService } from '../services/trackerService';
import { ConfirmDialog, useToast } from '../components/ui';
import { formatDateTime } from '../utils/dateUtils';

const EVENT_TYPE_BADGES: Record<EmailEventType, { label: string; className: string }> = {
  APPLICATION_CONFIRMATION: {
    label: 'Application Confirmation',
    className: 'bg-blue-50 text-status-applied border-blue-200',
  },
  ASSESSMENT: {
    label: 'Assessment',
    className: 'bg-violet-50 text-status-assessment border-violet-200',
  },
  INTERVIEW: {
    label: 'Interview',
    className: 'bg-amber-50 text-status-interview border-amber-200',
  },
  OFFER: {
    label: 'Offer',
    className: 'bg-emerald-50 text-status-offer border-emerald-200',
  },
  REJECTION: {
    label: 'Rejection',
    className: 'bg-rose-50 text-status-rejected border-rose-200',
  },
};

const ALL_STATUSES: { value: ApplicationStatus; label: string }[] = [
  { value: 'APPLIED', label: 'Applied' },
  { value: 'ONLINE_ASSESSMENT', label: 'Online Assessment' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SAVED', label: 'Saved' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

interface DraftCardState {
  companyName: string;
  jobRole: string;
  status: ApplicationStatus;
  deadline: string;
  notes: string;
  action: 'CREATE_NEW' | 'UPDATE_EXISTING';
  targetApplicationId: string;
  appSearch: string;
  allowDuplicate: boolean;
}

export const GmailSync: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [connection, setConnection] = useState<GmailConnectionResponse | null>(null);
  const [activeTab, setActiveTab] = useState<EmailReviewStatus>('PENDING');
  const [detections, setDetections] = useState<DetectedEmail[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftCardState>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnectConfirmOpen, setIsDisconnectConfirmOpen] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [oauthBanner, setOauthBanner] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const buildDraftsMap = (items: DetectedEmail[]) => {
    const map: Record<string, DraftCardState> = {};
    for (const item of items) {
      const hasMatch = Boolean(item.matchedApplicationId);
      map[item.id] = {
        companyName: item.companyName || '',
        jobRole: item.jobRole || '',
        status: item.suggestedStatus || 'APPLIED',
        deadline: item.extractedDeadline || '',
        notes: item.summaryNotes || '',
        action: hasMatch ? 'UPDATE_EXISTING' : 'CREATE_NEW',
        targetApplicationId: item.matchedApplicationId || '',
        appSearch: '',
        allowDuplicate: false,
      };
    }
    setDrafts(map);
  };

  const loadData = useCallback(async (tab: EmailReviewStatus = activeTab) => {
    try {
      setIsLoading(true);
      setError('');
      const [statusData, detectionsList, appsList] = await Promise.all([
        trackerService.getGmailStatus(),
        trackerService.getGmailDetections(tab),
        trackerService.getApplications(),
      ]);
      setConnection(statusData);
      setDetections(detectionsList);
      setApplications(appsList);
      if (tab === 'PENDING') {
        buildDraftsMap(detectionsList);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load Gmail synchronization data.');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    const oauth = searchParams.get('oauth');
    const reason = searchParams.get('reason');
    if (oauth) {
      if (oauth === 'connected') {
        setOauthBanner({
          type: 'success',
          text: 'Gmail account connected successfully. Click "Sync Now" to scan for recent job emails.',
        });
      } else if (oauth === 'denied') {
        setOauthBanner({
          type: 'warning',
          text: 'Gmail authorization was cancelled before completion.',
        });
      } else {
        setOauthBanner({
          type: 'error',
          text: `Gmail OAuth failed${reason ? ` (${reason})` : ''}. Please verify Google Cloud settings and try again.`,
        });
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    loadData(activeTab);
  }, [activeTab, loadData]);

  const handleConnectGmail = async () => {
    try {
      setIsConnecting(true);
      setError('');
      const { url } = await trackerService.getGmailOAuthUrl();
      window.location.href = url;
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Unable to start Gmail OAuth connection.';
      setError(msg);
      toast.error(msg);
      setIsConnecting(false);
    }
  };

  const handleSyncNow = async () => {
    try {
      setIsSyncing(true);
      setError('');
      const res = await trackerService.syncGmail();
      if (res.newlyDetected > 0) {
        toast.success(res.message);
      } else {
        toast.info(res.message);
      }
      window.dispatchEvent(new Event('gmail:updated'));
      await loadData(activeTab);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Gmail synchronization failed.';
      setError(msg);
      toast.error(msg);
      // Refresh status in case token transitioned to REAUTH_REQUIRED
      trackerService.getGmailStatus().then(setConnection).catch(() => {});
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    try {
      setIsDisconnecting(true);
      const updated = await trackerService.disconnectGmail(true);
      setConnection(updated);
      setIsDisconnectConfirmOpen(false);
      toast.info('Gmail account disconnected.');
      window.dispatchEvent(new Event('gmail:updated'));
      await loadData(activeTab);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to disconnect Gmail.');
    } finally {
      setIsDisconnecting(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<DraftCardState>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {
          companyName: '',
          jobRole: '',
          status: 'APPLIED',
          deadline: '',
          notes: '',
          action: 'CREATE_NEW',
          targetApplicationId: '',
          appSearch: '',
          allowDuplicate: false,
        }),
        ...patch,
      },
    }));
  };

  const handleApprove = async (item: DetectedEmail) => {
    const draft = drafts[item.id];
    if (!draft) return;

    if (draft.action === 'CREATE_NEW' && (!draft.companyName.trim() || !draft.jobRole.trim())) {
      toast.error('Please enter both Company Name and Job Role before creating an application.');
      return;
    }
    if (draft.action === 'UPDATE_EXISTING' && !draft.targetApplicationId) {
      toast.error('Please choose an existing application to update.');
      return;
    }

    const payload: ApproveEmailRequest = {
      action: draft.action,
      targetApplicationId: draft.action === 'UPDATE_EXISTING' ? draft.targetApplicationId : undefined,
      companyName: draft.companyName.trim(),
      jobRole: draft.jobRole.trim(),
      status: draft.status,
      deadline: draft.deadline || undefined,
      notes: draft.notes.trim() || undefined,
      allowDuplicate: draft.allowDuplicate,
    };

    try {
      setProcessingId(item.id);
      const res = await trackerService.approveGmailDetection(item.id, payload);
      toast.success(res.message);
      setDetections((prev) => prev.filter((d) => d.id !== item.id));
      window.dispatchEvent(new Event('applications:updated'));
      window.dispatchEvent(new Event('gmail:updated'));
      const refreshedStatus = await trackerService.getGmailStatus();
      setConnection(refreshedStatus);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not approve email detection.';
      toast.error(msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDismiss = async (id: string) => {
    try {
      setProcessingId(id);
      await trackerService.dismissGmailDetection(id);
      toast.info('Detection dismissed.');
      setDetections((prev) => prev.filter((d) => d.id !== id));
      window.dispatchEvent(new Event('gmail:updated'));
      const refreshedStatus = await trackerService.getGmailStatus();
      setConnection(refreshedStatus);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to dismiss detection.');
    } finally {
      setProcessingId(null);
    }
  };

  const pendingCount = connection?.pendingCount ?? 0;
  const isConnected = connection?.connected ?? false;
  const needsReauth = connection?.status === 'REAUTH_REQUIRED';

  const statusBadge = useMemo(() => {
    if (isConnected) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-status-offer text-xs font-semibold whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-status-offer" />
          <span>Connected</span>
        </span>
      );
    }
    if (needsReauth) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-status-interview text-xs font-semibold whitespace-nowrap shrink-0">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Reconnect Required</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-muted border border-line text-xs font-semibold whitespace-nowrap shrink-0">
        <span>Not Connected</span>
      </span>
    );
  }, [isConnected, needsReauth]);

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display text-ink">Gmail Sync & Email Review</h1>
          <p className="mt-1 text-sm text-muted">
            Detect job application updates automatically and review extracted changes before updating your tracker.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isConnected ? (
            <>
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-on-primary text-sm font-semibold shadow-card transition-all active:scale-[0.98] disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsDisconnectConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-line bg-surface hover:bg-rose-50 hover:text-status-rejected hover:border-rose-200 text-ink text-sm font-medium transition-colors shadow-card"
              >
                <Unlink className="w-4 h-4" />
                <span>Disconnect</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleConnectGmail}
              disabled={isConnecting || (connection !== null && !connection.configured)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-on-primary text-sm font-semibold shadow-card transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <Mail className="w-4 h-4" />
              <span>{isConnecting ? 'Redirecting...' : needsReauth ? 'Reconnect Gmail' : 'Connect Gmail'}</span>
            </button>
          )}
        </div>
      </header>

      {/* OAuth Callback Banner */}
      {oauthBanner && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            oauthBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : oauthBanner.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{oauthBanner.text}</span>
          <button
            type="button"
            onClick={() => setOauthBanner(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Reauth or Missing Server Configuration Warnings */}
      {connection && !connection.configured && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-status-interview shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Google OAuth credentials not configured</p>
            <p className="text-xs text-amber-800 mt-0.5">
              Set <code className="font-mono">GOOGLE_OAUTH_CLIENT_ID</code> and{' '}
              <code className="font-mono">GOOGLE_OAUTH_CLIENT_SECRET</code> in your backend environment to enable Gmail sign-in.
            </p>
          </div>
        </div>
      )}

      {needsReauth && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-status-interview shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Gmail authorization expired or was revoked</p>
              <p className="text-xs text-amber-800 mt-0.5">
                {connection?.statusMessage || 'Please reconnect your Gmail account to resume automatic synchronization.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleConnectGmail}
            className="px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-on-primary text-xs font-semibold transition-colors"
          >
            Reconnect Gmail
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 2. Connection Overview Summary Bar */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 space-y-2 sm:col-span-2 lg:col-span-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Connection Status</span>
            {statusBadge}
          </div>
          <p className="text-sm font-semibold text-ink truncate">
            {connection?.gmailAddress || 'No Gmail account linked'}
          </p>
          <p className="text-xs text-muted">Read-only Gmail access (gmail.readonly)</p>
        </div>

        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 space-y-2">
          <span className="text-xs font-medium text-muted uppercase tracking-wider block">
            Awaiting Review
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{pendingCount}</span>
            <span className="text-xs font-medium text-muted">
              {pendingCount === 1 ? 'pending email' : 'pending emails'}
            </span>
          </div>
          <p className="text-xs text-muted">Nothing is added without your explicit approval</p>
        </div>

        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 space-y-2">
          <span className="text-xs font-medium text-muted uppercase tracking-wider block">
            Last Synced
          </span>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Clock className="w-4 h-4 text-subtle shrink-0" />
            <span>{connection?.lastSyncedAt ? formatDateTime(connection.lastSyncedAt) : 'Not synced yet'}</span>
          </div>
          <p className="text-xs text-muted">Auto-sync runs every 5 minutes when connected</p>
        </div>
      </section>

      {/* 3. Review Status Filter Tabs */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
        <div role="tablist" aria-label="Detection review tabs" className="inline-flex items-center rounded-xl bg-surface-container-low p-1">
          {([
            { id: 'PENDING', label: `Pending Review (${pendingCount})` },
            { id: 'APPROVED', label: 'Approved' },
            { id: 'DISMISSED', label: 'Dismissed' },
          ] as { id: EmailReviewStatus; label: string }[]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs transition-all ${
                activeTab === tab.id
                  ? 'bg-surface font-semibold text-brand-600 shadow-card'
                  : 'font-medium text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-muted">
          Showing <strong className="text-ink">{detections.length}</strong> item{detections.length === 1 ? '' : 's'}
        </span>
      </section>

      {/* 4. Detection Cards List */}
      {isLoading ? (
        <div className="flex items-center justify-center min-h-[260px]">
          <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : detections.length === 0 ? (
        <div className="bg-surface border border-line rounded-2xl p-12 text-center shadow-card">
          <Inbox className="w-12 h-12 text-subtle mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-ink">
            {activeTab === 'PENDING'
              ? 'No emails awaiting review'
              : activeTab === 'APPROVED'
              ? 'No approved email detections yet'
              : 'No dismissed detections'}
          </h3>
          <p className="text-xs text-muted mt-1 max-w-md mx-auto">
            {activeTab === 'PENDING'
              ? isConnected
                ? 'Click "Sync Now" to check your Gmail inbox for confirmations, assessments, interviews, offers, or updates.'
                : 'Connect your Gmail account above to detect job application emails automatically.'
              : 'Processed items appear here for your audit trail.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {detections.map((item) => {
            const eventCfg = EVENT_TYPE_BADGES[item.eventType] || EVENT_TYPE_BADGES.APPLICATION_CONFIRMATION;
            const draft = drafts[item.id];
            const isBusy = processingId === item.id;
            const confidencePct = item.confidence ? Math.round(item.confidence * 100) : null;

            const filteredApps =
              draft && draft.appSearch.trim()
                ? applications.filter(
                    (a) =>
                      a.companyName.toLowerCase().includes(draft.appSearch.toLowerCase()) ||
                      a.jobRole.toLowerCase().includes(draft.appSearch.toLowerCase())
                  )
                : applications;

            return (
              <article
                key={item.id}
                className="bg-surface border border-line rounded-2xl shadow-card p-5 sm:p-6 space-y-4"
              >
                {/* Email Metadata Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-line">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${eventCfg.className}`}
                      >
                        {eventCfg.label}
                      </span>
                      {confidencePct !== null && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-50 text-brand-600 text-[11px] font-semibold">
                          <Sparkles className="w-3 h-3" />
                          {confidencePct}% match
                        </span>
                      )}
                      <span className="text-xs text-muted">{formatDateTime(item.emailDate)}</span>
                    </div>

                    <h3 className="text-base font-semibold text-ink leading-snug">
                      {item.subject || '(No Subject)'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="truncate">From: {item.fromEmail}</span>
                      {(item.companyName || item.jobRole) && (
                        <span className="text-ink font-medium">
                          {item.companyName || 'Unknown Company'}
                          {item.jobRole ? ` · ${item.jobRole}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.gmailThreadId && /^[A-Za-z0-9_-]+$/.test(item.gmailThreadId) && (
                    <a
                      href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(item.gmailThreadId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-surface-container-low hover:bg-surface-container text-xs font-medium text-ink transition-colors shrink-0"
                    >
                      <span>Open in Gmail</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {/* Extracted Summary & Snippet */}
                {(item.summaryNotes || item.snippet) && (
                  <div className="p-3.5 rounded-xl bg-surface-container-low border border-line space-y-1 text-xs">
                    {item.summaryNotes && (
                      <p className="font-medium text-ink">{item.summaryNotes}</p>
                    )}
                    {item.snippet && item.snippet !== item.summaryNotes && (
                      <p className="text-muted leading-relaxed line-clamp-2">{item.snippet}</p>
                    )}
                  </div>
                )}

                {/* Pending Editable Review & Approval Controls */}
                {activeTab === 'PENDING' && draft && (
                  <div className="space-y-4 pt-1">
                    {item.matchedApplicationId && item.matchedApplicationSummary && (
                      <div className="p-3 rounded-xl bg-brand-50/70 border border-brand-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-brand-700 font-medium">
                          <Link2 className="w-4 h-4 shrink-0" />
                          <span>
                            Suggested existing match: <strong>{item.matchedApplicationSummary}</strong>
                          </span>
                        </div>
                        <span className="text-[11px] text-brand-600 font-medium">
                          Confirm below before updating
                        </span>
                      </div>
                    )}

                    {/* Action Choice */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateDraft(item.id, { action: 'CREATE_NEW' })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          draft.action === 'CREATE_NEW'
                            ? 'bg-brand-600 text-on-primary border-brand-600'
                            : 'bg-surface text-muted border-line hover:text-ink'
                        }`}
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Create New Application</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => updateDraft(item.id, { action: 'UPDATE_EXISTING' })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          draft.action === 'UPDATE_EXISTING'
                            ? 'bg-brand-600 text-on-primary border-brand-600'
                            : 'bg-surface text-muted border-line hover:text-ink'
                        }`}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Link & Update Existing Application</span>
                      </button>
                    </div>

                    {/* Existing Application Selector when Updating */}
                    {draft.action === 'UPDATE_EXISTING' && (
                      <div className="p-3.5 rounded-xl border border-line bg-surface-container-low/50 space-y-2.5">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={draft.appSearch}
                            onChange={(e) => updateDraft(item.id, { appSearch: e.target.value })}
                            placeholder="Search your existing applications by company or role..."
                            className="w-full pl-8 pr-3 py-2 rounded-lg border border-line bg-surface text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-brand-600"
                          />
                        </div>
                        <select
                          value={draft.targetApplicationId}
                          onChange={(e) => updateDraft(item.id, { targetApplicationId: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:border-brand-600"
                        >
                          <option value="">— Select existing application —</option>
                          {filteredApps.map((app) => (
                            <option key={app.id} value={app.id}>
                              {app.companyName} — {app.jobRole} ({app.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Editable Extracted Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {draft.action === 'CREATE_NEW' && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                              Company Name *
                            </label>
                            <input
                              type="text"
                              value={draft.companyName}
                              onChange={(e) => updateDraft(item.id, { companyName: e.target.value })}
                              placeholder="e.g., Google"
                              className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:border-brand-600"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                              Job Role *
                            </label>
                            <input
                              type="text"
                              value={draft.jobRole}
                              onChange={(e) => updateDraft(item.id, { jobRole: e.target.value })}
                              placeholder="e.g., Software Engineer"
                              className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:border-brand-600"
                            />
                          </div>
                        </>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                          Application Status
                        </label>
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            updateDraft(item.id, { status: e.target.value as ApplicationStatus })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:border-brand-600"
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                          Deadline (Optional)
                        </label>
                        <input
                          type="date"
                          value={draft.deadline}
                          onChange={(e) => updateDraft(item.id, { deadline: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:border-brand-600"
                        />
                      </div>

                      <div className={draft.action === 'CREATE_NEW' ? 'sm:col-span-2 lg:col-span-4' : 'sm:col-span-2'}>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                          Notes
                        </label>
                        <input
                          type="text"
                          value={draft.notes}
                          onChange={(e) => updateDraft(item.id, { notes: e.target.value })}
                          placeholder="Add notes saved to application history..."
                          className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink focus:outline-none focus:border-brand-600"
                        />
                      </div>
                    </div>

                    {/* Approve / Dismiss Footer */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-line">
                      <button
                        type="button"
                        onClick={() => handleDismiss(item.id)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-surface hover:bg-surface-container text-muted hover:text-ink text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Dismiss</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApprove(item)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-on-primary text-xs font-semibold shadow-card transition-all active:scale-[0.98] disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {isBusy
                            ? 'Applying...'
                            : draft.action === 'CREATE_NEW'
                            ? 'Approve & Create Application'
                            : 'Approve & Update Application'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Approved / Dismissed Read-Only Footer */}
                {activeTab !== 'PENDING' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-muted">
                      {item.companyName && (
                        <span className="font-semibold text-ink">{item.companyName}</span>
                      )}
                      {item.jobRole && <span>· {item.jobRole}</span>}
                    </div>

                    {item.linkedApplicationId && (
                      <Link
                        to={`/applications/${item.linkedApplicationId}`}
                        className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
                      >
                        <span>View Linked Application</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={isDisconnectConfirmOpen}
        onClose={() => setIsDisconnectConfirmOpen(false)}
        onConfirm={handleConfirmDisconnect}
        title="Disconnect Gmail Account"
        description="Your stored OAuth tokens will be revoked and pending unapproved detections cleared. Existing job applications remain safe."
        confirmLabel="Disconnect Gmail"
        loading={isDisconnecting}
      />
    </div>
  );
};
