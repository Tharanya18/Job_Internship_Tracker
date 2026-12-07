import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, Tag, FileText, Briefcase } from 'lucide-react';
import { Application, CreateReminderRequest, ReminderType } from '../../types';
import { trackerService } from '../../services/trackerService';

interface CreateReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateReminderRequest) => Promise<void>;
  preselectedApplicationId?: string;
}

const REMINDER_TYPES: { value: ReminderType; label: string; desc: string }[] = [
  { value: 'DEADLINE', label: 'Deadline Alert', desc: 'Application submission cutoff' },
  { value: 'ASSESSMENT', label: 'Online Assessment (OA)', desc: 'Coding test or skill challenge' },
  { value: 'INTERVIEW', label: 'Interview Preparation', desc: 'Technical or HR interview round' },
  { value: 'FOLLOW_UP', label: 'Recruiter Follow-up', desc: 'Email check-in or portal update' },
  { value: 'CUSTOM', label: 'Custom Note', desc: 'Personal task or reminder' },
];

export const CreateReminderModal: React.FC<CreateReminderModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  preselectedApplicationId,
}) => {
  const [title, setTitle] = useState('');
  const [reminderType, setReminderType] = useState<ReminderType>('CUSTOM');
  const [applicationId, setApplicationId] = useState(preselectedApplicationId || '');
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [notes, setNotes] = useState('');
  const [applications, setApplications] = useState<Application[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      // Default to tomorrow 9:00 AM local time
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);

      const year = tomorrow.getFullYear();
      const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const day = String(tomorrow.getDate()).padStart(2, '0');
      const hours = String(tomorrow.getHours()).padStart(2, '0');
      const minutes = String(tomorrow.getMinutes()).padStart(2, '0');
      setDateTimeLocal(`${year}-${month}-${day}T${hours}:${minutes}`);

      setTitle('');
      setNotes('');
      setReminderType(preselectedApplicationId ? 'INTERVIEW' : 'CUSTOM');
      setApplicationId(preselectedApplicationId || '');
      setError('');

      // Load applications for optional linking
      trackerService.getApplications()
        .then((apps) => setApplications(apps))
        .catch((err) => console.error('Failed to load apps for reminder:', err));
    }
  }, [isOpen, preselectedApplicationId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Reminder title is required.');
      return;
    }

    if (!dateTimeLocal) {
      setError('Please select a date and time.');
      return;
    }

    try {
      setIsSubmitting(true);
      // Convert browser local time to UTC ISO-8601 string (REQ-5)
      const dateObj = new Date(dateTimeLocal);
      if (isNaN(dateObj.getTime())) {
        setError('Invalid date/time value.');
        return;
      }
      const reminderDateUtc = dateObj.toISOString();

      await onSubmit({
        title: title.trim(),
        reminderType,
        reminderDate: reminderDateUtc,
        applicationId: applicationId ? applicationId : undefined,
        notes: notes.trim() ? notes.trim() : undefined,
      });
      onClose();
    } catch (err: any) {
      console.error('Failed to create reminder:', err);
      setError(err?.response?.data?.message || 'Failed to save reminder.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-surface rounded-modal shadow-overlay max-w-lg w-full border border-line overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-line flex items-center justify-between bg-surface-container-low/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-brand-50 text-brand-600 rounded-xl">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-ink text-base">Schedule New Reminder</h3>
              <p className="text-xs text-muted">Set timezone-aware deadlines and task alerts</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-subtle hover:text-ink hover:bg-surface-container rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
              Reminder Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Coding assessment due on HackerRank"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface text-sm text-ink placeholder:text-subtle focus:outline-hidden focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600"
            />
          </div>

          {/* Type & Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                Category Type
              </label>
              <select
                value={reminderType}
                onChange={(e) => setReminderType(e.target.value as ReminderType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong text-sm text-ink bg-surface focus:outline-hidden focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600"
              >
                {REMINDER_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                Date & Time (Local) <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={dateTimeLocal}
                onChange={(e) => setDateTimeLocal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface text-sm text-ink focus:outline-hidden focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600"
              />
            </div>
          </div>

          {/* Optional Application Link */}
          <div>
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
              Link to Application (Optional)
            </label>
            <select
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong text-sm text-ink bg-surface focus:outline-hidden focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600"
            >
              <option value="">— Standalone Reminder (No specific app) —</option>
              {applications.map((app) => (
                <option key={app.id} value={app.id}>
                  {app.companyName} — {app.jobRole} ({app.status})
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
              Additional Notes / Link (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Portal link, test duration, or preparation tips"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface text-sm text-ink placeholder:text-subtle focus:outline-hidden focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-line flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-muted hover:text-ink hover:bg-surface-container rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-sm font-semibold text-on-primary bg-brand-600 hover:bg-brand-700 rounded-xl shadow-card transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Set Reminder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
