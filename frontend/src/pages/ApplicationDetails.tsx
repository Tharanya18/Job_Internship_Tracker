import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Building,
  Briefcase,
  MapPin,
  Calendar,
  ExternalLink,
  Clock,
  FileText,
  Trash2,
  ArrowRightCircle,
  History,
  CheckCircle2,
  Bell,
  Plus,
  Sparkles,
} from 'lucide-react';
import { Application, ApplicationHistory, ApplicationStatus, CreateReminderRequest, Reminder } from '../types';
import { trackerService } from '../services/trackerService';
import { StatusBadge } from '../components/applications/StatusBadge';
import { StatusTransitionModal } from '../components/applications/StatusTransitionModal';
import { DeleteConfirmModal } from '../components/applications/DeleteConfirmModal';
import { CreateReminderModal } from '../components/reminders/CreateReminderModal';
import { AiFollowUpModal } from '../components/applications/AiFollowUpModal';
import { formatDate, formatDateTime, isOverdue } from '../utils/dateUtils';

export const ApplicationDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [application, setApplication] = useState<Application | null>(null);
  const [history, setHistory] = useState<ApplicationHistory[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [isTransitionOpen, setIsTransitionOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [isAiFollowUpOpen, setIsAiFollowUpOpen] = useState(false);

  const loadData = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const [app, historyList, reminderList] = await Promise.all([
        trackerService.getApplicationById(id),
        trackerService.getApplicationHistory(id),
        trackerService.getRemindersForApplication(id),
      ]);
      setApplication(app);
      setHistory(historyList);
      setReminders(reminderList);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load application details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleStatusChange = async (appId: string, newStatus: ApplicationStatus, notes?: string) => {
    await trackerService.updateStatus(appId, { newStatus, notes });
    loadData();
  };

  const handleDelete = async (appId: string, reason: string) => {
    await trackerService.deleteApplication(appId, reason);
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
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-sm text-gray-500">Loading application details...</p>
      </div>
    );
  }

  if (error || !application) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-gray-200 text-center max-w-lg mx-auto">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Application Not Found</h3>
        <p className="text-sm text-gray-500 mb-4">{error || 'Could not find the requested application.'}</p>
        <Link
          to="/applications"
          className="inline-flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Applications</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Navigation Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          to="/applications"
          className="inline-flex items-center space-x-2 text-sm font-semibold text-gray-500 hover:text-indigo-600 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Applications</span>
        </Link>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setIsAiFollowUpOpen(true)}
            className="flex items-center space-x-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-2 rounded-xl text-sm font-semibold transition border border-indigo-200 shadow-xs"
            title="Draft an outreach email to the recruiter"
          >
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>AI Email Drafter</span>
          </button>
          <button
            onClick={() => setIsTransitionOpen(true)}
            className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-xs transition"
          >
            <ArrowRightCircle className="w-4 h-4" />
            <span>Update Stage</span>
          </button>
          <button
            onClick={() => setIsDeleteOpen(true)}
            className="flex items-center space-x-2 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-2 rounded-xl text-sm font-semibold transition"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Main Header Card */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-6">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-extrabold text-2xl shrink-0">
              {application.companyName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
                {application.companyName}
              </h1>
              <p className="text-base text-gray-600 font-medium">{application.jobRole}</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <StatusBadge
              status={application.status}
              isInteractive
              onStatusChange={(newStatus) =>
                handleStatusChange(application.id, newStatus, `Stage updated to ${newStatus}`)
              }
            />
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
          <div>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
              Job Type
            </span>
            <div className="flex items-center space-x-2 text-sm font-semibold text-gray-800">
              <Briefcase className="w-4 h-4 text-gray-400" />
              <span>{application.jobType ? application.jobType.replace('_', ' ') : 'Internship'}</span>
            </div>
          </div>

          <div>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
              Location
            </span>
            <div className="flex items-center space-x-2 text-sm font-semibold text-gray-800">
              <MapPin className="w-4 h-4 text-gray-400" />
              <span>{application.location || 'Remote / Unspecified'}</span>
            </div>
          </div>

          <div>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
              Applied Date
            </span>
            <div className="flex items-center space-x-2 text-sm font-semibold text-gray-800">
              <Calendar className="w-4 h-4 text-gray-400" />
              <span>{formatDate(application.appliedDate)}</span>
            </div>
          </div>

          <div>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
              Deadline
            </span>
            <div
              className={`flex items-center space-x-2 text-sm font-semibold ${
                isOverdue(application.deadline) ? 'text-rose-600' : 'text-gray-800'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatDate(application.deadline)}</span>
            </div>
          </div>
        </div>

        {/* Links & Notes */}
        {(application.jobUrl || application.notes) && (
          <div className="mt-6 pt-6 border-t border-gray-100 space-y-4">
            {application.jobUrl && (
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Job Posting URL
                </span>
                <a
                  href={application.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-indigo-600 hover:underline inline-flex items-center space-x-1"
                >
                  <span>{application.jobUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {application.notes && (
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Application Notes
                </span>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-sm text-gray-700 whitespace-pre-wrap">
                  {application.notes}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Status History Timeline Section */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs">
        <div className="flex items-center space-x-2 mb-6">
          <History className="w-5 h-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-gray-900">Application Timeline & Status History</h2>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-gray-500">No status changes recorded yet.</p>
        ) : (
          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-indigo-100">
            {history.map((record, index) => (
              <div key={record.id || index} className="relative group">
                {/* Timeline Dot */}
                <div className="absolute -left-6 top-1.5 w-4 h-4 rounded-full bg-indigo-600 ring-4 ring-indigo-50 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                    <div className="flex items-center space-x-2">
                      {record.oldStatus && (
                        <>
                          <span className="font-semibold text-gray-600">
                            {record.oldStatus.replace('_', ' ')}
                          </span>
                          <span className="text-gray-400">→</span>
                        </>
                      )}
                      <span className="font-bold text-indigo-700">
                        {record.newStatus ? record.newStatus.replace('_', ' ') : 'DELETED'}
                      </span>
                    </div>
                    <span className="text-gray-400 font-medium">
                      {formatDateTime(record.changedAt)}
                    </span>
                  </div>

                  {record.notes && (
                    <p className="text-sm text-gray-700 font-medium">{record.notes}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Linked Reminders Section */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-2">
            <Bell className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-gray-900">Application Reminders & Alerts</h2>
          </div>
          <button
            onClick={() => setIsReminderModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Reminder
          </button>
        </div>

        {reminders.length === 0 ? (
          <p className="text-sm text-gray-500">
            No specific reminders scheduled for this application. Click "Add Reminder" to set one.
          </p>
        ) : (
          <div className="space-y-3">
            {reminders.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-200 gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-full font-semibold bg-indigo-100 text-indigo-700 shrink-0">
                    {r.reminderType}
                  </span>
                  <div className="min-w-0">
                    <p className={`font-semibold truncate ${r.completed ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                      {r.title}
                    </p>
                    <p className="text-gray-500 mt-0.5">{formatDateTime(r.reminderDate)}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleToggleReminderComplete(r.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    r.completed
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                  }`}
                >
                  {r.completed ? 'Completed' : 'Mark Done'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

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
