import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  Video,
  Award,
  Plus,
  ArrowRight,
  TrendingUp,
  LayoutGrid,
  CheckCircle2,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { Application, ApplicationStatus, OverviewStats } from '../types';
import { trackerService } from '../services/trackerService';
import { OverviewCard } from '../components/dashboard/OverviewCard';
import { ApproachingDeadlines } from '../components/dashboard/ApproachingDeadlines';
import { StatusBadge } from '../components/applications/StatusBadge';
import { QuickAddModal } from '../components/applications/QuickAddModal';
import { formatDate } from '../utils/dateUtils';
import { seedDemoPortfolio } from '../utils/demoData';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<OverviewStats | null>(null);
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
      const [statsData, appsData] = await Promise.all([
        trackerService.getOverviewStats(),
        trackerService.getApplications(),
      ]);
      setStats(statsData);
      setApplications(appsData);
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

  const handleQuickAdd = async (data: any) => {
    await trackerService.createApplication(data);
    setIsQuickAddOpen(false);
    await loadDashboardData();
  };

  const handleSeedDemo = async () => {
    try {
      setIsSeedingDemo(true);
      setError('');
      const res = await seedDemoPortfolio();
      setSeedSuccessMsg(`Demo portfolio loaded: created ${res.count} applications and ${res.remindersCount} reminders.`);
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
      await loadDashboardData();
    } catch (err) {
      console.error('Failed to update application status:', err);
    }
  };

  const recentApplications = applications.slice(0, 5);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-500">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard Overview</h1>
          <p className="text-sm text-slate-500 mt-1">
            Track your job application pipeline, immediate deadlines, and interview progress.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleSeedDemo}
            disabled={isSeedingDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 shadow-sm transition-colors disabled:opacity-50"
            title="Inject curated portfolio with Google, Amazon, Stripe, and reminders"
          >
            <Sparkles className={`w-4 h-4 text-amber-600 ${isSeedingDemo ? 'animate-spin' : ''}`} />
            {isSeedingDemo ? 'Seeding Portfolio...' : 'Load Demo Portfolio'}
          </button>
          <Link
            to="/applications?view=kanban"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 shadow-sm transition-colors"
          >
            <LayoutGrid className="w-4 h-4 text-slate-500" />
            Kanban Board
          </Link>
          <button
            onClick={() => setIsQuickAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Quick Add
          </button>
        </div>
      </div>

      {seedSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-800 flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{seedSuccessMsg}</span>
          </div>
          <button
            onClick={() => setSeedSuccessMsg('')}
            className="text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <OverviewCard
          title="Total Applications"
          value={stats?.totalApplications ?? 0}
          subtitle="All submitted & tracked jobs"
          icon={FileText}
          variant="blue"
        />
        <OverviewCard
          title="In Progress"
          value={stats?.inProgress ?? 0}
          subtitle="Active assessment & interview pipeline"
          icon={Clock}
          variant="indigo"
        />
        <OverviewCard
          title="Interviews Scheduled"
          value={stats?.interviews ?? 0}
          subtitle="Current interview rounds"
          icon={Video}
          variant="amber"
        />
        <OverviewCard
          title="Offers Received"
          value={stats?.offers ?? 0}
          subtitle="Celebration milestones"
          icon={Award}
          variant="emerald"
        />
      </div>

      {/* Middle Grid: Deadlines & Action Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Approaching Deadlines Widget */}
        <div className="lg:col-span-2">
          <ApproachingDeadlines
            applications={applications}
            onStatusChange={handleStatusChange}
          />
        </div>

        {/* Action & Analytics Hub Card */}
        <div className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-xl p-6 text-white shadow-md flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-200 text-xs font-semibold mb-4 border border-indigo-400/20">
              <TrendingUp className="w-3.5 h-3.5" />
              Pipeline Analytics
            </div>
            <h3 className="text-xl font-bold tracking-tight">Conversion Insights</h3>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Explore your application-to-offer funnel, status distribution charts, and rolling 6-month submission trends.
            </p>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-700/60 space-y-3">
            <Link
              to="/analytics"
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium text-sm text-white transition-colors"
            >
              <span>View Detailed Analytics</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/applications"
              className="w-full inline-flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 font-medium text-sm text-slate-200 transition-colors border border-slate-700"
            >
              <span>Manage All Applications</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Applications Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-slate-900">Recent Applications</h3>
            <p className="text-xs text-slate-500 mt-0.5">Your most recently updated job applications</p>
          </div>
          <Link
            to="/applications"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors inline-flex items-center gap-1"
          >
            View all ({applications.length})
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentApplications.length === 0 ? (
          <div className="py-12 text-center px-4">
            <CheckCircle2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h4 className="text-base font-semibold text-slate-800">No applications tracked yet</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Get started by adding your first job application or instantly load our curated demo portfolio.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={handleSeedDemo}
                disabled={isSeedingDemo}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 shadow-sm transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                {isSeedingDemo ? 'Seeding...' : 'Load Curated Demo Portfolio'}
              </button>
              <button
                onClick={() => setIsQuickAddOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Application
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto min-h-[260px]">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Company</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Applied Date</th>
                  <th className="px-6 py-3">Deadline</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentApplications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      <Link
                        to={`/applications/${app.id}`}
                        className="hover:text-indigo-600 transition-colors"
                      >
                        {app.companyName}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{app.jobRole}</td>
                    <td className="px-6 py-4">
                      <StatusBadge
                        status={app.status}
                        isInteractive={true}
                        onStatusChange={(newStatus: ApplicationStatus) => handleStatusChange(app.id, newStatus)}
                      />
                    </td>
                    <td className="px-6 py-4 text-slate-500">{formatDate(app.appliedDate)}</td>
                    <td className="px-6 py-4 text-slate-500">
                      {app.deadline ? (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {formatDate(app.deadline)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/applications/${app.id}`}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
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
      </div>

      {/* Quick Add Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onSubmit={handleQuickAdd}
      />
    </div>
  );
};
