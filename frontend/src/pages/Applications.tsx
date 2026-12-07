import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  Table,
  Kanban,
  Building,
  MapPin,
  Calendar,
  ExternalLink,
  Trash2,
  Clock,
  ArrowRightCircle,
  Eye,
} from 'lucide-react';
import { Application, ApplicationStatus, JobType } from '../types';
import { trackerService } from '../services/trackerService';
import { StatusBadge } from '../components/applications/StatusBadge';
import { QuickAddModal } from '../components/applications/QuickAddModal';
import { StatusTransitionModal } from '../components/applications/StatusTransitionModal';
import { DeleteConfirmModal } from '../components/applications/DeleteConfirmModal';
import { PageSpinner } from '../components/ui';
import { formatDate, isOverdue } from '../utils/dateUtils';

const kanbanColumns: {
  status: ApplicationStatus;
  title: string;
  topBorder: string;
  countBadge: string;
}[] = [
  {
    status: 'SAVED',
    title: 'Saved',
    topBorder: 'border-t-zinc-400',
    countBadge: 'bg-zinc-200/80 text-zinc-700',
  },
  {
    status: 'APPLIED',
    title: 'Applied',
    topBorder: 'border-t-status-applied',
    countBadge: 'bg-blue-100 text-blue-700',
  },
  {
    status: 'ONLINE_ASSESSMENT',
    title: 'Assessment',
    topBorder: 'border-t-status-assessment',
    countBadge: 'bg-violet-100 text-violet-700',
  },
  {
    status: 'INTERVIEW',
    title: 'Interview',
    topBorder: 'border-t-status-interview',
    countBadge: 'bg-amber-100 text-amber-800',
  },
  {
    status: 'OFFER',
    title: 'Offer',
    topBorder: 'border-t-status-offer',
    countBadge: 'bg-emerald-100 text-emerald-800',
  },
  {
    status: 'REJECTED',
    title: 'Rejected',
    topBorder: 'border-t-status-rejected',
    countBadge: 'bg-rose-100 text-rose-700',
  },
];

export const Applications: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView =
    searchParams.get('view') === 'kanban' || searchParams.get('view') === 'board'
      ? 'kanban'
      : 'table';

  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [jobTypeFilter, setJobTypeFilter] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>(initialView);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [transitionApp, setTransitionApp] = useState<Application | null>(null);
  const [deleteApp, setDeleteApp] = useState<Application | null>(null);

  useEffect(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'kanban' || viewParam === 'board') {
      setViewMode('kanban');
    } else if (viewParam === 'table') {
      setViewMode('table');
    }
  }, [searchParams]);

  const handleViewSwitch = (mode: 'table' | 'kanban') => {
    setViewMode(mode);
    if (mode === 'kanban') {
      setSearchParams({ view: 'kanban' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const notifyAppsUpdated = () => {
    window.dispatchEvent(new Event('applications:updated'));
  };

  const fetchApplications = async () => {
    try {
      setIsLoading(true);
      const data = await trackerService.getApplications({
        status: statusFilter ? (statusFilter as ApplicationStatus) : undefined,
        jobType: jobTypeFilter ? (jobTypeFilter as JobType) : undefined,
        search: search.trim() || undefined,
      });
      setApplications(data);
    } catch (err) {
      console.error('Failed to load applications:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [statusFilter, jobTypeFilter]);

  // Handle direct status change from dropdown pill
  const handleDirectStatusChange = async (appId: string, newStatus: ApplicationStatus) => {
    try {
      const updated = await trackerService.updateStatus(appId, {
        newStatus,
        notes: `Direct stage update to ${newStatus}`,
      });
      setApplications((prev) => prev.map((app) => (app.id === appId ? updated : app)));
      notifyAppsUpdated();
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  // Handle detailed status change from modal
  const handleTransitionSubmit = async (appId: string, newStatus: ApplicationStatus, notes?: string) => {
    const updated = await trackerService.updateStatus(appId, { newStatus, notes });
    setApplications((prev) => prev.map((app) => (app.id === appId ? updated : app)));
    notifyAppsUpdated();
  };

  // Handle deletion
  const handleDeleteConfirm = async (appId: string, reason: string) => {
    await trackerService.deleteApplication(appId, reason);
    setApplications((prev) => prev.filter((app) => app.id !== appId));
    notifyAppsUpdated();
  };

  // Filtered applications based on current search input
  const filteredApps = applications.filter((app) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      app.companyName.toLowerCase().includes(q) ||
      app.jobRole.toLowerCase().includes(q) ||
      (app.location && app.location.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display text-ink">My Applications</h1>
          <p className="text-sm text-muted mt-1">
            Track and advance all your job and internship opportunities
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Segmented View Toggle */}
          <div
            aria-label="View Switcher"
            className="inline-flex items-center p-1 rounded-xl bg-surface border border-line shadow-card"
            role="group"
          >
            <button
              type="button"
              onClick={() => handleViewSwitch('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'table'
                  ? 'bg-brand-50 text-brand-600'
                  : 'text-muted hover:text-ink'
              }`}
              title="Table View"
            >
              <Table className="w-4 h-4" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewSwitch('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'kanban'
                  ? 'bg-brand-50 text-brand-600'
                  : 'text-muted hover:text-ink'
              }`}
              title="Kanban Board View"
            >
              <Kanban className="w-4 h-4" />
              <span className="hidden sm:inline">Board</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-on-primary text-sm font-medium shadow-card active:scale-[0.98] transition-all duration-150"
          >
            <Plus className="w-4 h-4" />
            <span>Add Application</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <section className="bg-surface border border-line rounded-2xl p-4 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search company, role, or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-line bg-surface text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600 transition-colors"
            />
          </div>

          <div className="flex items-center gap-3">
            <Filter className="w-4 h-4 text-muted hidden sm:inline-block shrink-0" />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-line bg-surface text-xs font-medium text-ink focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600 cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="SAVED">Saved</option>
              <option value="APPLIED">Applied</option>
              <option value="ONLINE_ASSESSMENT">Assessment</option>
              <option value="INTERVIEW">Interview</option>
              <option value="OFFER">Offer</option>
              <option value="REJECTED">Rejected</option>
              <option value="WITHDRAWN">Withdrawn</option>
            </select>

            <select
              aria-label="Filter by job type"
              value={jobTypeFilter}
              onChange={(e) => setJobTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-line bg-surface text-xs font-medium text-ink focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600 cursor-pointer"
            >
              <option value="">All Types</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="FULL_TIME">Full-time</option>
              <option value="PART_TIME">Part-time</option>
            </select>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      {isLoading ? (
        <PageSpinner label="Loading your applications..." />
      ) : filteredApps.length === 0 ? (
        <div className="p-12 text-center bg-surface rounded-2xl border border-line shadow-card">
          <Building className="w-12 h-12 text-subtle mx-auto mb-3" />
          <h3 className="text-base font-semibold text-ink">No applications found</h3>
          <p className="text-sm text-muted mt-1 max-w-sm mx-auto">
            {search || statusFilter || jobTypeFilter
              ? 'Try adjusting your filters or search keywords.'
              : 'Add your first job application using the Add Application button above.'}
          </p>
          {!search && !statusFilter && !jobTypeFilter && (
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="mt-4 px-4 py-2 bg-brand-600 text-on-primary rounded-xl text-sm font-medium hover:bg-brand-700 transition shadow-card"
            >
              Add First Application
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* Table View */
        <section className="rounded-2xl border border-line bg-surface shadow-card overflow-hidden">
          <div className="overflow-x-auto min-h-[280px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-background">
                  <th className="py-3.5 px-5 text-xs font-semibold tracking-wider text-muted uppercase">
                    Company & Role
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold tracking-wider text-muted uppercase">
                    Type & Location
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold tracking-wider text-muted uppercase">
                    Stage / Status
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold tracking-wider text-muted uppercase">
                    Dates
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold tracking-wider text-muted uppercase text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredApps.map((app) => (
                  <tr
                    key={app.id}
                    className="hover:bg-surface-container-low/70 transition-colors"
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-full bg-brand-50 text-brand-600 font-semibold text-sm flex items-center justify-center shrink-0">
                          {app.companyName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/applications/${app.id}`}
                            className="text-sm font-semibold text-ink hover:text-brand-600 transition-colors block truncate"
                          >
                            {app.companyName}
                          </Link>
                          <p className="text-sm text-muted truncate">{app.jobRole}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-5">
                      <div className="flex flex-col items-start gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-surface-container text-muted text-[11px] font-semibold tracking-wide uppercase">
                          {app.jobType ? app.jobType.replace('_', ' ') : 'INTERNSHIP'}
                        </span>
                        {app.location && (
                          <div className="flex items-center gap-1 text-sm text-muted">
                            <MapPin className="w-3.5 h-3.5 text-subtle shrink-0" />
                            <span>{app.location}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-5 whitespace-nowrap">
                      <StatusBadge
                        status={app.status}
                        isInteractive
                        onStatusChange={(newStatus) =>
                          handleDirectStatusChange(app.id, newStatus)
                        }
                      />
                    </td>

                    <td className="py-4 px-5">
                      <div className="flex flex-col gap-1 text-xs">
                        <div className="flex items-center gap-1.5 text-muted">
                          <Calendar className="w-3.5 h-3.5 text-subtle shrink-0" />
                          <span>Applied: {formatDate(app.appliedDate)}</span>
                        </div>
                        {app.deadline && (
                          <div
                            className={`flex items-center gap-1.5 font-medium ${
                              isOverdue(app.deadline)
                                ? 'text-status-rejected'
                                : 'text-status-interview'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>Due: {formatDate(app.deadline)}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 text-muted">
                        {app.jobUrl && (
                          <a
                            href={app.jobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg hover:bg-surface-container hover:text-ink transition-colors"
                            title="Open Job Link"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setTransitionApp(app)}
                          className="p-1.5 rounded-lg hover:bg-surface-container hover:text-brand-600 transition-colors"
                          title="Detailed Stage Update & Notes"
                        >
                          <ArrowRightCircle className="w-4 h-4" />
                        </button>
                        <Link
                          to={`/applications/${app.id}`}
                          className="p-1.5 rounded-lg hover:bg-surface-container hover:text-ink transition-colors"
                          title="View Details & History"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteApp(app)}
                          className="p-1.5 rounded-lg hover:bg-error-container hover:text-status-rejected transition-colors"
                          title="Delete Application"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Kanban Board View */
        <section
          aria-label="Applications Kanban Board"
          className="flex gap-4 overflow-x-auto pb-4 items-start"
        >
          {kanbanColumns.map((col) => {
            const colApps = filteredApps.filter((a) => a.status === col.status);
            return (
              <div
                key={col.status}
                className={`flex w-72 shrink-0 flex-col rounded-xl border border-line border-t-2 ${col.topBorder} bg-surface-container-low/70 p-3 min-h-[360px]`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
                    {col.title}
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${col.countBadge}`}
                  >
                    {colApps.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto max-h-[640px] pr-0.5">
                  {colApps.map((app) => (
                    <article
                      key={app.id}
                      className="rounded-xl border border-line bg-surface p-4 shadow-card transition-all hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/applications/${app.id}`}
                          className="text-sm font-semibold text-ink hover:text-brand-600 transition-colors line-clamp-1"
                        >
                          {app.companyName}
                        </Link>
                        <div className="shrink-0">
                          <StatusBadge
                            status={app.status}
                            isInteractive
                            onStatusChange={(newStatus) =>
                              handleDirectStatusChange(app.id, newStatus)
                            }
                          />
                        </div>
                      </div>

                      <p className="mt-1.5 text-sm font-medium text-ink/90 line-clamp-1">
                        {app.jobRole}
                      </p>

                      {app.location && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                          <MapPin className="w-3.5 h-3.5 text-subtle shrink-0" />
                          <span className="truncate">{app.location}</span>
                        </div>
                      )}

                      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                        <span className="text-xs text-subtle">
                          {app.appliedDate ? formatDate(app.appliedDate) : '—'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setTransitionApp(app)}
                            className="rounded-md p-1 text-subtle transition-colors hover:bg-brand-50 hover:text-brand-600"
                            title="Advance stage"
                          >
                            <ArrowRightCircle className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteApp(app)}
                            className="rounded-md p-1 text-subtle transition-colors hover:bg-rose-50 hover:text-status-rejected"
                            title="Delete application"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}

                  {colApps.length === 0 && (
                    <div className="rounded-xl border border-dashed border-line bg-surface/50 py-8 text-center text-xs text-subtle">
                      No items in {col.title}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Modals */}
      <QuickAddModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSubmit={async (data) => {
          await trackerService.createApplication(data);
          notifyAppsUpdated();
          fetchApplications();
        }}
      />

      <StatusTransitionModal
        application={transitionApp}
        isOpen={!!transitionApp}
        onClose={() => setTransitionApp(null)}
        onSubmit={handleTransitionSubmit}
      />

      <DeleteConfirmModal
        application={deleteApp}
        isOpen={!!deleteApp}
        onClose={() => setDeleteApp(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};
