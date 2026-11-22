import React, { useState } from 'react';
import { X, ArrowRight, MessageSquare, Tag } from 'lucide-react';
import { Application, ApplicationStatus } from '../../types';
import { StatusBadge } from './StatusBadge';

interface StatusTransitionModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (applicationId: string, newStatus: ApplicationStatus, notes?: string) => Promise<void>;
}

const statusOptions: ApplicationStatus[] = [
  'SAVED',
  'APPLIED',
  'ONLINE_ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
];

export const StatusTransitionModal: React.FC<StatusTransitionModalProps> = ({
  application,
  isOpen,
  onClose,
  onSubmit,
}) => {
  if (!isOpen || !application) return null;

  const [newStatus, setNewStatus] = useState<ApplicationStatus>(application.status);
  const [notes, setNotes] = useState('');
  const [emailReference, setEmailReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    let combinedNotes = notes.trim();
    if (emailReference.trim()) {
      combinedNotes = combinedNotes
        ? `${combinedNotes} | Ref: ${emailReference.trim()}`
        : `Ref: ${emailReference.trim()}`;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(application.id, newStatus, combinedNotes || undefined);
      setNotes('');
      setEmailReference('');
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Update Application Stage</h3>
            <p className="text-xs text-gray-500">{application.companyName} — {application.jobRole}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between">
            <div>
              <span className="text-xs text-gray-500 block">Current Status</span>
              <StatusBadge status={application.status} />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-400" />
            <div>
              <span className="text-xs text-gray-500 block">Target Status</span>
              <StatusBadge status={newStatus} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Select New Stage *
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ApplicationStatus)}
              className="block w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
            >
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Transition Notes / Updates
            </label>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute top-2.5 left-3 pointer-events-none text-gray-400">
                <MessageSquare className="w-4 h-4" />
              </div>
              <textarea
                rows={2}
                placeholder="e.g. Cleared technical screen; received invitation for final interview"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Email / Portal Reference (Optional)
            </label>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Tag className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="e.g. Email from recruiter (Sara) / Workday invite"
                value={emailReference}
                onChange={(e) => setEmailReference(e.target.value)}
                className="block w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm disabled:opacity-50 transition"
            >
              {isSubmitting ? 'Updating...' : 'Confirm Stage Change'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
