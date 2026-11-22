import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
import { formatDate, isOverdue } from '../utils/dateUtils';

const kanbanColumns: { status: ApplicationStatus; title: string; color: string }[] = [
  { status: 'SAVED', title: 'Saved', color: 'border-t-gray-400' },
  { status: 'APPLIED', title: 'Applied', color: 'border-t-blue-500' },
  { status: 'ONLINE_ASSESSMENT', title: 'Assessment', color: 'border-t-purple-500' },
  { status: 'INTERVIEW', title: 'Interview', color: 'border-t-amber-500' },
  { status: 'OFFER', title: 'Offer', color: 'border-t-emerald-500' },
  { status: 'REJECTED', title: 'Rejected', color: 'border-t-rose-500' },
];

export const Applications: React.FC = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [jobTypeFilter, setJobTypeFilter] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [transitionApp, setTransitionApp] = useState<Application | null>(null);
  const [deleteApp, setDeleteApp] = useState<Application | null>(null);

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
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  // Handle detailed status change from modal
  const handleTransitionSubmit = async (appId: string, newStatus: ApplicationStatus, notes?: string) => {
    const updated = await trackerService.updateStatus(appId, { newStatus, notes });
    setApplications((prev) => prev.map((app) => (app.id === appId ? updated : app)));
  };

  // Handle deletion
  const handleDeleteConfirm = async (appId: string, reason: string) => {
    await trackerService.deleteApplication(appId, reason);
    setApplications((prev) => prev.filter((app) => app.id !== appId));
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
      {/* Top Banner & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            My Applications
          </h1>
          <p className="text-sm text-gray-500">
            Track and advance all your job and internship opportunities
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Hybrid View Toggle */}
          <div className="bg-gray-100 p-1 rounded-xl flex items-center space-x-1 border border-gray-200">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="Table View"
            >
              <Table className="w-4 h-4" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition ${
                viewMode === 'kanban'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="Kanban Board View"
            >
              <Kanban className="w-4 h-4" />
              <span className="hidden sm:inline">Board</span>
            </button>
          </div>

          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Application</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-xs border border-gray-200 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search company, role, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="block w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
          />
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-600"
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
          </div>

          <select
            value={jobTypeFilter}
            onChange={(e) => setJobTypeFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-600"
          >
            <option value="">All Types</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="FULL_TIME">Full-time</option>
            <option value="PART_TIME">Part-time</option>
          </select>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-gray-200">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">Loading your applications...</p>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-gray-200 shadow-xs">
          <Building className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-gray-800">No applications found</h3>
          <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
            {search || statusFilter || jobTypeFilter
              ? 'Try adjusting your filters or search keywords.'
              : 'Add your first job application using the Quick Add button above.'}
          </p>
          {!search && !statusFilter && (
            <button
              onClick={() => setIsAddOpen(true)}
              className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition"
            >
              Add First Application
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* Table View */
        <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Company & Role</th>
                  <th className="px-6 py-3.5">Type & Location</th>
                  <th className="px-6 py-3.5">Stage / Status</th>
                  <th className="px-6 py-3.5">Dates</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredApps.map((app) => (
                  <tr key={app.id} className="hover:bg-gray-50/70 transition">
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                          {app.companyName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <Link
                            to={`/applications/${app.id}`}
                            className="font-bold text-gray-900 hover:text-indigo-600 transition flex items-center space-x-1"
                          >
                            <span>{app.companyName}</span>
                          </Link>
                          <p className="text-xs text-gray-500">{app.jobRole}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <span className="inline-block text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                          {app.jobType ? app.jobType.replace('_', ' ') : 'Internship'}
                        </span>
                        {app.location && (
                          <div className="flex items-center text-xs text-gray-500 space-x-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{app.location}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge
                        status={app.status}
                        isInteractive
                        onStatusChange={(newStatus) =>
                          handleDirectStatusChange(app.id, newStatus)
                        }
                      />
                    </td>

                    <td className="px-6 py-4">
                      <div className="text-xs space-y-1">
                        <div className="text-gray-600 flex items-center space-x-1">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>Applied: {formatDate(app.appliedDate)}</span>
                        </div>
                        {app.deadline && (
                          <div
                            className={`flex items-center space-x-1 font-medium ${
                              isOverdue(app.deadline)
                                ? 'text-rose-600 font-semibold'
                                : 'text-amber-700'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Due: {formatDate(app.deadline)}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {app.jobUrl && (
                          <a
                            href={app.jobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-gray-100 transition"
                            title="Open Job Link"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={() => setTransitionApp(app)}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition"
                          title="Detailed Stage Update & Notes"
                        >
                          <ArrowRightCircle className="w-4 h-4" />
                        </button>
                        <Link
                          to={`/applications/${app.id}`}
                          className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition"
                          title="View Details & History"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => setDeleteApp(app)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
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
        </div>
      ) : (
        /* Kanban Board View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 overflow-x-auto pb-4">
          {kanbanColumns.map((col) => {
            const colApps = filteredApps.filter((a) => a.status === col.status);
            return (
              <div
                key={col.status}
                className={`bg-gray-100/70 rounded-2xl p-3 border-t-4 ${col.color} border border-gray-200 flex flex-col min-w-[240px]`}
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-gray-700">
                    {col.title}
                  </h4>
                  <span className="text-xs font-bold bg-white text-gray-600 px-2 py-0.5 rounded-full border border-gray-200">
                    {colApps.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto max-h-[600px]">
                  {colApps.map((app) => (
                    <div
                      key={app.id}
                      className="bg-white rounded-xl p-3 shadow-xs border border-gray-200 hover:shadow-md transition space-y-2 group"
                    >
                      <div className="flex items-start justify-between">
                        <Link
                          to={`/applications/${app.id}`}
                          className="font-bold text-sm text-gray-900 hover:text-indigo-600 line-clamp-1"
                        >
                          {app.companyName}
                        </Link>
                        <StatusBadge
                          status={app.status}
                          isInteractive
                          onStatusChange={(newStatus) =>
                            handleDirectStatusChange(app.id, newStatus)
                          }
                        />
                      </div>

                      <p className="text-xs text-gray-600 font-medium line-clamp-1">
                        {app.jobRole}
                      </p>

                      {app.location && (
                        <div className="flex items-center text-xs text-gray-400 space-x-1">
                          <MapPin className="w-3 h-3" />
                          <span className="truncate">{app.location}</span>
                        </div>
                      )}

                      <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
                        <span>{formatDate(app.appliedDate)}</span>
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => setTransitionApp(app)}
                            className="p-1 hover:text-indigo-600 hover:bg-gray-100 rounded"
                            title="Update Stage"
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteApp(app)}
                            className="p-1 hover:text-rose-600 hover:bg-gray-100 rounded"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <QuickAddModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSubmit={async (data) => {
          await trackerService.createApplication(data);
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
