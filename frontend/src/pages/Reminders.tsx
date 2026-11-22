import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  ExternalLink,
  AlertCircle,
  Tag,
  Filter,
} from 'lucide-react';
import { CreateReminderRequest, Reminder, ReminderType } from '../types';
import { trackerService } from '../services/trackerService';
import { CreateReminderModal } from '../components/reminders/CreateReminderModal';
import { formatDateTime } from '../utils/dateUtils';

const REMINDER_TYPE_STYLES: Record<
  ReminderType,
  { label: string; badgeBg: string; badgeText: string; borderColor: string }
> = {
  DEADLINE: {
    label: 'Deadline',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-700',
    borderColor: 'border-rose-200',
  },
  ASSESSMENT: {
    label: 'Assessment',
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-700',
    borderColor: 'border-indigo-200',
  },
  INTERVIEW: {
    label: 'Interview',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-700',
    borderColor: 'border-amber-200',
  },
  FOLLOW_UP: {
    label: 'Follow-up',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    borderColor: 'border-blue-200',
  },
  CUSTOM: {
    label: 'Custom',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    borderColor: 'border-slate-200',
  },
};

export const Reminders: React.FC = () => {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [selectedType, setSelectedType] = useState<ReminderType | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadReminders = async () => {
    try {
      setIsLoading(true);
      setError('');
      let data: Reminder[];
      if (activeTab === 'upcoming') {
        data = await trackerService.getUpcomingReminders();
      } else if (activeTab === 'completed') {
        data = await trackerService.getReminders(true);
      } else {
        data = await trackerService.getReminders();
      }
      setReminders(data);
    } catch (err: any) {
      console.error('Failed to load reminders:', err);
      setError('Failed to fetch reminders. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReminders();
  }, [activeTab]);

  const handleToggleComplete = async (id: string) => {
    try {
      await trackerService.toggleReminderComplete(id);
      await loadReminders();
    } catch (err) {
      console.error('Failed to toggle reminder completion:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this reminder?')) {
      try {
        await trackerService.deleteReminder(id);
        setReminders((prev) => prev.filter((r) => r.id !== id));
      } catch (err) {
        console.error('Failed to delete reminder:', err);
      }
    }
  };

  const handleCreateReminder = async (data: CreateReminderRequest) => {
    await trackerService.createReminder(data);
    setIsModalOpen(false);
    await loadReminders();
  };

  const filteredReminders = reminders.filter((r) => {
    if (selectedType !== 'ALL' && r.reminderType !== selectedType) {
      return false;
    }
    return true;
  });

  const getUrgencyBadge = (dateStr: string, completed: boolean) => {
    if (completed) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          Completed
        </span>
      );
    }

    const targetDate = new Date(dateStr);
    const now = new Date();
    const diffHours = (targetDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (diffHours < 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
          <AlertCircle className="w-3 h-3 text-red-600" />
          Overdue
        </span>
      );
    }
    if (diffHours <= 24) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
          <Clock className="w-3 h-3 text-amber-600" />
          Due Today
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
        <Clock className="w-3 h-3 text-blue-500" />
        Upcoming
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reminders & Alerts</h1>
          <p className="text-sm text-slate-500 mt-1">
            Never miss an online assessment, interview round, or submission deadline.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Schedule Reminder
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filter Tabs & Categories */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'upcoming'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upcoming
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'completed'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Completed
          </button>
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'all'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Reminders
          </button>
        </div>

        {/* Category Pill Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs font-medium text-slate-400 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Type:
          </span>
          <button
            onClick={() => setSelectedType('ALL')}
            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
              selectedType === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All
          </button>
          {(Object.keys(REMINDER_TYPE_STYLES) as ReminderType[]).map((type) => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                selectedType === type
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {REMINDER_TYPE_STYLES[type].label}
            </button>
          ))}
        </div>
      </div>

      {/* Reminders List */}
      {isLoading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredReminders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800">No reminders found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {activeTab === 'upcoming'
              ? "You don't have any upcoming reminders scheduled."
              : activeTab === 'completed'
              ? 'No completed reminders yet.'
              : 'Start tracking deadlines and interviews by scheduling your first reminder.'}
          </p>
          <button
            onClick={() => setIsModalOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule a Reminder
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReminders.map((reminder) => {
            const typeConfig = REMINDER_TYPE_STYLES[reminder.reminderType] || REMINDER_TYPE_STYLES.CUSTOM;

            return (
              <div
                key={reminder.id}
                className={`bg-white rounded-xl border p-4 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  reminder.completed ? 'border-slate-200 opacity-75' : 'border-slate-200'
                }`}
              >
                {/* Left: Checkbox & Info */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    onClick={() => handleToggleComplete(reminder.id)}
                    className="mt-0.5 p-1 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors shrink-0"
                    title={reminder.completed ? 'Mark as incomplete' : 'Mark as complete'}
                  >
                    {reminder.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 hover:text-indigo-500" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.borderColor}`}
                      >
                        {typeConfig.label}
                      </span>
                      <h4
                        className={`text-sm font-semibold truncate ${
                          reminder.completed ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {reminder.title}
                      </h4>
                    </div>

                    {reminder.notes && (
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                        {reminder.notes}
                      </p>
                    )}

                    {/* Metadata line */}
                    <div className="mt-2 flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1 font-medium text-slate-700">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatDateTime(reminder.reminderDate)}
                      </span>

                      {getUrgencyBadge(reminder.reminderDate, reminder.completed)}

                      {reminder.applicationId && (
                        <Link
                          to={`/applications/${reminder.applicationId}`}
                          className="font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 ml-auto sm:ml-0 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {reminder.companyName || 'View Application'}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    onClick={() => handleDelete(reminder.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Delete reminder"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Reminder Modal */}
      <CreateReminderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateReminder}
      />
    </div>
  );
};
