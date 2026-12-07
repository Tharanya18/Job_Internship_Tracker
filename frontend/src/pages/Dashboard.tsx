import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderOpen,
  TrendingUp,
  Calendar,
  Award,
  Plus,
  ArrowRight,
  Kanban,
  CheckCircle2,
  Sparkles,
  BarChart3,
} from 'lucide-react';
import { Application, ApplicationStatus, ConversionRates, OverviewStats } from '../types';
import { trackerService } from '../services/trackerService';
import { OverviewCard } from '../components/dashboard/OverviewCard';
import { ApproachingDeadlines } from '../components/dashboard/ApproachingDeadlines';
import { StatusBadge } from '../components/applications/StatusBadge';
import { QuickAddModal } from '../components/applications/QuickAddModal';
import { PageSpinner } from '../components/ui';
import { formatDate } from '../utils/dateUtils';
import { seedDemoPortfolio } from '../utils/demoData';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [conversion, setConversion] = useState<ConversionRates | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [seedSuccessMsg, setSeedSuccessMsg] = useState('');

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      setError('');
      const [statsData, appsData, conversionData] = await Promise.all([
        trackerService.getOverviewStats(),
        trackerService.getApplications(),
        trackerService.getConversionRates(),
      ]);
      setStats(statsData);
      setApplications(appsData);
      setConversion(conversionData);
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
      setError('Unable to load dashboard data. Please verify your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const notifyAppsUpdated = () => {
    window.dispatchEvent(new Event('applications:updated'));
  };

  const handleQuickAdd = async (data: any) => {
    await trackerService.createApplication(data);
    setIsQuickAddOpen(false);
    notifyAppsUpdated();
    await loadDashboardData();
  };

  const handleSeedDemo = async () => {
    try {
      setIsSeedingDemo(true);
      setError('');
      const res = await seedDemoPortfolio();
      setSeedSuccessMsg(
        `Demo portfolio loaded: created ${res.count} applications and ${res.remindersCount} reminders.`
      );
      notifyAppsUpdated();
      await loadDashboardData();
      setTimeout(() => setSeedSuccessMsg(''), 6000);
    } catch (err) {
      console.error('Failed to seed demo data:', err);
      setError('Failed to seed demo data. Please verify your connection.');
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const handleStatusChange = async (appId: string, newStatus: ApplicationStatus) => {
    try {
      await trackerService.updateStatus(appId, { newStatus });
      notifyAppsUpdated();
      await loadDashboardData();
    } catch (err) {
      console.error('Failed to update application status:', err);
    }
  };

  const recentApplications = applications.slice(0, 5);
  const totalApps = stats?.totalApplications ?? 0;
  const inProgressCount = stats?.inProgress ?? 0;
  const interviewsCount = stats?.interviews ?? 0;
  const offersCount = stats?.offers ?? 0;

  const inProgressPct =
    totalApps > 0 ? `${((inProgressCount / totalApps) * 100).toFixed(1)}%` : undefined;
  const offersPct =
    totalApps > 0 ? `${((offersCount / totalApps) * 100).toFixed(1)}%` : undefined;

  const stageBars = [
    {
      label: 'Applied',
      count: conversion?.applied ?? 0,
      barClass: 'bg-brand-500 group-hover:bg-brand-600',
    },
    {
      label: 'Assessment',
      count: conversion?.assessment ?? 0,
      barClass: 'bg-status-assessment opacity-90 group-hover:opacity-100',
    },
    {
      label: 'Interview',
      count: conversion?.interview ?? 0,
      barClass: 'bg-brand-600 group-hover:bg-brand-700',
    },
    {
      label: 'Offer',
      count: conversion?.offer ?? 0,
      barClass: 'bg-status-offer opacity-90 group-hover:opacity-100',
    },
  ];
  const maxStageCount = Math.max(1, ...stageBars.map((b) => b.count));

  if (isLoading) {
    return <PageSpinner label="Loading your dashboard..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-display text-ink">Dashboard Overview</h1>
          <p className="text-sm text-muted mt-1">
            Track your job application pipeline, immediate deadlines, and interview progress.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={isSeedingDemo}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-ink border border-line text-sm font-medium active:scale-[0.98] transition-all duration-150 disabled:opacity-50"
            title="Inject curated portfolio with Google, Amazon, Stripe, and reminders"
          >
            <Sparkles className={`w-4 h-4 text-brand-600 ${isSeedingDemo ? 'animate-spin' : ''}`} />
            <span>{isSeedingDemo ? 'Seeding Portfolio...' : 'Load Demo Portfolio'}</span>
          </button>
          <Link
            to="/applications?view=kanban"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-container-low text-ink border border-line shadow-card text-sm font-medium active:scale-[0.98] transition-all duration-150"
          >
            <Kanban className="w-4 h-4 text-muted" />
            <span>Kanban Board</span>
          </Link>
          <button
            type="button"
            onClick={() => setIsQuickAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-on-primary shadow-card text-sm font-medium active:scale-[0.98] transition-all duration-150"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Add</span>
          </button>
        </div>
      </div>

      {seedSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-800 flex items-center justify-between shadow-card">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-status-offer shrink-0" />
            <span>{seedSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSeedSuccessMsg('')}
            className="text-xs text-emerald-700 hover:text-emerald-900 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-status-rejected">
          {error}
        </div>
      )}

      {/* KPI Metric Row (4-column grid) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <OverviewCard
          title="Total Applications"
          value={totalApps}
          badgeText={totalApps > 0 ? 'Active' : undefined}
          subtitle="All submitted & tracked jobs"
          icon={FolderOpen}
          variant="neutral"
        />
        <OverviewCard
          title="In Progress"
          value={inProgressCount}
          badgeText={inProgressPct}
          subtitle="Active assessment & interview pipeline"
          icon={TrendingUp}
          variant="indigo"
        />
        <OverviewCard
          title="Interviews Scheduled"
          value={interviewsCount}
          badgeText={interviewsCount > 0 ? 'Upcoming' : undefined}
          subtitle="Current interview rounds"
          icon={Calendar}
          variant="amber"
        />
        <OverviewCard
          title="Offers Received"
          value={offersCount}
          badgeText={offersPct}
          subtitle="Celebration milestones"
          icon={Award}
          variant="emerald"
        />
      </section>

      {/* Middle Row (Asymmetric 12-column grid) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (7 cols): Conversion Insights & Pipeline Velocity */}
        <div className="lg:col-span-7 bg-surface rounded-xl border border-line shadow-card p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-title text-ink">Conversion Insights</h2>
              <p className="text-sm text-muted mt-0.5">
                Pipeline velocity across active application stages
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 text-brand-600 text-xs font-medium self-start">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
              Active Pipeline
            </span>
          </div>

          {/* Vertical Bar Chart */}
          <div className="my-6 pt-4">
            <div className="grid grid-cols-4 gap-4 sm:gap-6 items-end h-52 px-2">
              {stageBars.map((bar) => {
                const heightPct =
                  bar.count === 0
                    ? 0
                    : Math.max(12, Math.round((bar.count / maxStageCount) * 100));
                return (
                  <div
                    key={bar.label}
                    className="flex flex-col items-center h-full justify-end group"
                  >
                    <span className="text-sm font-medium text-ink tabular-nums mb-2">
                      {bar.count}
                    </span>
                    <div className="w-full max-w-[56px] h-40 bg-surface-container-low rounded-t-xl flex items-end overflow-hidden">
                      <div
                        className={`w-full rounded-t-xl transition-all duration-300 ${bar.barClass}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="mt-3 text-xs font-medium text-muted">{bar.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/analytics"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-ink text-sm font-medium active:scale-[0.98] transition-all duration-150"
            >
              <BarChart3 className="w-4 h-4 text-brand-600" />
              <span>View Detailed Analytics</span>
            </Link>
            <Link
              to="/applications"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-brand-600 hover:bg-brand-50 text-sm font-medium active:scale-[0.98] transition-all duration-150"
            >
              <span>Manage All Applications</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Right (5 cols): Approaching Deadlines */}
        <div className="lg:col-span-5">
          <ApproachingDeadlines
            applications={applications}
            onStatusChange={handleStatusChange}
          />
        </div>
      </section>

      {/* Bottom Row: Recent Applications Table */}
      <section className="bg-surface rounded-xl border border-line shadow-card overflow-hidden">
        <div className="px-6 py-5 border-b border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-title text-ink">Recent Applications</h2>
            <p className="text-sm text-muted mt-0.5">
              Your most recently updated job applications
            </p>
          </div>
          <Link
            to="/applications"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors"
          >
            <span>View all ({applications.length})</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {recentApplications.length === 0 ? (
          <div className="py-12 text-center px-4">
            <CheckCircle2 className="w-12 h-12 text-subtle mx-auto mb-3" />
            <h4 className="text-base font-semibold text-ink">No applications tracked yet</h4>
            <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
              Get started by adding your first job application or instantly load our curated demo portfolio.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSeedDemo}
                disabled={isSeedingDemo}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-ink bg-surface-container-low border border-line rounded-xl hover:bg-surface-container transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                {isSeedingDemo ? 'Seeding...' : 'Load Curated Demo Portfolio'}
              </button>
              <button
                type="button"
                onClick={() => setIsQuickAddOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-on-primary bg-brand-600 rounded-xl hover:bg-brand-700 shadow-card transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Application
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto min-h-[260px]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-background border-b border-line text-xs font-medium text-muted uppercase tracking-wider">
                  <th className="px-6 py-3">Company</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Applied Date</th>
                  <th className="px-6 py-3">Deadline</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentApplications.map((app) => (
                  <tr
                    key={app.id}
                    className="hover:bg-surface-container-low transition-colors duration-150"
                  >
                    <td className="px-6 py-4 font-medium text-ink whitespace-nowrap">
                      <Link
                        to={`/applications/${app.id}`}
                        className="hover:text-brand-600 transition-colors"
                      >
                        {app.companyName}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-muted whitespace-nowrap">{app.jobRole}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge
                        status={app.status}
                        isInteractive={true}
                        onStatusChange={(newStatus: ApplicationStatus) =>
                          handleStatusChange(app.id, newStatus)
                        }
                      />
                    </td>
                    <td className="px-6 py-4 text-muted whitespace-nowrap">
                      {formatDate(app.appliedDate)}
                    </td>
                    <td className="px-6 py-4 text-muted whitespace-nowrap">
                      {app.deadline ? formatDate(app.deadline) : '—'}
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <Link
                        to={`/applications/${app.id}`}
                        className="text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick Add Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onSubmit={handleQuickAdd}
      />
    </div>
  );
};
