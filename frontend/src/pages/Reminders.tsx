import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Plus,
  CheckCircle2,
  Check,
  Trash2,
  ExternalLink,
  AlertCircle,
  Filter,
} from 'lucide-react';
import { CreateReminderRequest, Reminder, ReminderType } from '../types';
import { trackerService } from '../services/trackerService';
import { CreateReminderModal } from '../components/reminders/CreateReminderModal';
import { formatDateTime } from '../utils/dateUtils';

const REMINDER_TYPE_STYLES: Record<
  ReminderType,
  { label: string; badgeClass: string }
> = {
  DEADLINE: {
    label: 'Deadline',
    badgeClass: 'bg-rose-50 text-rose-600 border-rose-200',
  },
  ASSESSMENT: {
    label: 'Assessment',
    badgeClass: 'bg-indigo-50 text-brand-600 border-indigo-200',
  },
  INTERVIEW: {
    label: 'Interview',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  FOLLOW_UP: {
    label: 'Follow-up',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  CUSTOM: {
    label: 'Custom',
    badgeClass: 'bg-surface-container text-muted border-line',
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

  const filteredReminders = useMemo(
    () =>
      reminders.filter((r) => {
        if (selectedType !== 'ALL' && r.reminderType !== selectedType) {
          return false;
        }
        return true;
      }),
    [reminders, selectedType]
  );

  const groupedReminders = useMemo(() => {
    const nowMs = Date.now();
    const overdue: Reminder[] = [];
    const upcoming: Reminder[] = [];
    const completed: Reminder[] = [];

    for (const r of filteredReminders) {
      if (r.completed) {
        completed.push(r);
      } else if (new Date(r.reminderDate).getTime() < nowMs) {
        overdue.push(r);
      } else {
        upcoming.push(r);
      }
    }

    return { overdue, upcoming, completed };
  }, [filteredReminders]);

  const getUrgencyBadge = (dateStr: string, completed: boolean) => {
    if (completed) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-status-offer">
          <CheckCircle2 className="w-3 h-3" />
          Completed
        </span>
      );
    }

    const targetDate = new Date(dateStr);
    const diffHours = (targetDate.getTime() - Date.now()) / (1000 * 60 * 60);

    if (diffHours < 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
          <AlertCircle className="w-3 h-3" />
          Overdue
        </span>
      );
    }
    if (diffHours <= 24) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
          <Clock className="w-3 h-3" />
          Due Today
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
        <Clock className="w-3 h-3" />
        Upcoming
      </span>
    );
  };

  const renderReminderCard = (reminder: Reminder) => {
    const typeConfig = REMINDER_TYPE_STYLES[reminder.reminderType] || REMINDER_TYPE_STYLES.CUSTOM;

    return (
      <article
        key={reminder.id}
        className={`flex items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover ${
          reminder.completed ? 'opacity-75' : ''
        }`}
      >
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => handleToggleComplete(reminder.id)}
            aria-label={
              reminder.completed
                ? `Mark ${reminder.title} as incomplete`
                : `Mark ${reminder.title} as completed`
            }
            title={reminder.completed ? 'Mark as incomplete' : 'Mark as complete'}
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
              reminder.completed
                ? 'border-status-offer bg-status-offer text-white'
                : 'border-line-strong text-transparent hover:border-brand-600'
            }`}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typeConfig.badgeClass}`}
              >
                {typeConfig.label}
              </span>
              <h3
                className={`text-sm font-semibold ${
                  reminder.completed ? 'line-through text-muted' : 'text-ink'
                }`}
              >
                {reminder.title}
              </h3>
            </div>

            {reminder.notes && (
              <p className="text-xs text-muted leading-relaxed line-clamp-2">
                {reminder.notes}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-subtle shrink-0" />
                <span>{formatDateTime(reminder.reminderDate)}</span>
              </span>

              {getUrgencyBadge(reminder.reminderDate, reminder.completed)}

              {reminder.applicationId && (
                <Link
                  to={`/applications/${reminder.applicationId}`}
                  className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span>{reminder.companyName || 'View Application'}</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleDelete(reminder.id)}
          aria-label="Delete reminder"
          title="Delete reminder"
          className="rounded-lg p-1.5 text-subtle transition-colors hover:bg-rose-50 hover:text-rose-600 shrink-0"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </article>
    );
  };

  return (
    <>
      <div className="space-y-6">
        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-display text-ink">Reminders & Alerts</h1>
            <p className="mt-1 text-sm text-muted">
              Never miss an online assessment, interview round, or submission deadline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-on-primary shadow-card transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
            <span>Schedule Reminder</span>
          </button>
        </header>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Filter Controls Bar */}
        <section
          aria-label="Filter and status controls"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card"
        >
          {/* Segmented Status Tabs */}
          <div
            aria-label="Reminder status"
            role="tablist"
            className="inline-flex items-center rounded-xl bg-surface-container-low p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'upcoming'}
              onClick={() => setActiveTab('upcoming')}
              className={`rounded-lg px-3.5 py-1.5 text-xs transition-all ${
                activeTab === 'upcoming'
                  ? 'bg-surface font-semibold text-brand-600 shadow-card'
                  : 'font-medium text-muted hover:text-ink'
              }`}
            >
              Upcoming
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'completed'}
              onClick={() => setActiveTab('completed')}
              className={`rounded-lg px-3.5 py-1.5 text-xs transition-all ${
                activeTab === 'completed'
                  ? 'bg-surface font-semibold text-brand-600 shadow-card'
                  : 'font-medium text-muted hover:text-ink'
              }`}
            >
              Completed
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`rounded-lg px-3.5 py-1.5 text-xs transition-all ${
                activeTab === 'all'
                  ? 'bg-surface font-semibold text-brand-600 shadow-card'
                  : 'font-medium text-muted hover:text-ink'
              }`}
            >
              All Reminders
            </button>
          </div>

          {/* Category Type Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-muted">
              <Filter className="h-3.5 w-3.5 text-subtle" />
              <span>Type:</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedType('ALL')}
              className={`rounded-full px-3 py-1 text-xs transition-colors ${
                selectedType === 'ALL'
                  ? 'bg-ink font-semibold text-white'
                  : 'bg-surface-container font-medium text-muted hover:bg-surface-container-high hover:text-ink'
              }`}
            >
              All
            </button>
            {(Object.keys(REMINDER_TYPE_STYLES) as ReminderType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedType(type)}
                className={`rounded-full px-3 py-1 text-xs transition-colors ${
                  selectedType === type
                    ? 'bg-brand-600 font-semibold text-on-primary'
                    : 'bg-surface-container font-medium text-muted hover:bg-surface-container-high hover:text-ink'
                }`}
              >
                {REMINDER_TYPE_STYLES[type].label}
              </button>
            ))}
          </div>
        </section>

        {/* Reminders List */}
        {isLoading ? (
          <div className="flex items-center justify-center min-h-[300px]">
            <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredReminders.length === 0 ? (
          <div className="bg-surface rounded-2xl border border-line p-12 text-center shadow-card">
            <Calendar className="w-12 h-12 text-subtle mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-ink">No reminders found</h3>
            <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
              {activeTab === 'upcoming'
                ? "You don't have any upcoming reminders scheduled."
                : activeTab === 'completed'
                ? 'No completed reminders yet.'
                : 'Start tracking deadlines and interviews by scheduling your first reminder.'}
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-on-primary bg-brand-600 rounded-xl hover:bg-brand-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule a Reminder</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedReminders.overdue.length > 0 && (
              <section aria-labelledby="overdue-heading">
                <div className="mb-3 flex items-center gap-2.5">
                  <h2
                    id="overdue-heading"
                    className="text-sm font-semibold uppercase tracking-wider text-ink"
                  >
                    Overdue
                  </h2>
                  <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-rose-100 px-2 text-xs font-semibold text-rose-700">
                    {groupedReminders.overdue.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {groupedReminders.overdue.map(renderReminderCard)}
                </div>
              </section>
            )}

            {groupedReminders.upcoming.length > 0 && (
              <section aria-labelledby="upcoming-heading">
                <div className="mb-3 flex items-center gap-2.5">
                  <h2
                    id="upcoming-heading"
                    className="text-sm font-semibold uppercase tracking-wider text-ink"
                  >
                    Upcoming
                  </h2>
                  <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-brand-50 px-2 text-xs font-semibold text-brand-600">
                    {groupedReminders.upcoming.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {groupedReminders.upcoming.map(renderReminderCard)}
                </div>
              </section>
            )}

            {groupedReminders.completed.length > 0 && (
              <section aria-labelledby="completed-heading">
                <div className="mb-3 flex items-center gap-2.5">
                  <h2
                    id="completed-heading"
                    className="text-sm font-semibold uppercase tracking-wider text-ink"
                  >
                    Completed
                  </h2>
                  <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-emerald-50 px-2 text-xs font-semibold text-status-offer">
                    {groupedReminders.completed.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {groupedReminders.completed.map(renderReminderCard)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Create Reminder Modal */}
      <CreateReminderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateReminder}
      />
    </>
  );
};
