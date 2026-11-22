import React, { useState } from 'react';
import { Trash2, X, AlertTriangle } from 'lucide-react';
import { Application } from '../../types';

interface DeleteConfirmModalProps {
  application: Application | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (applicationId: string, reason: string) => Promise<void>;
}

const predefinedReasons = [
  'Received another job offer',
  'Application rejected by company',
  'No longer interested in this role',
  'Applied by mistake / duplicate entry',
  'Position closed / cancelled',
  'Other (Custom reason)',
];

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  application,
  isOpen,
  onClose,
  onConfirm,
}) => {
  if (!isOpen || !application) return null;

  const [selectedReason, setSelectedReason] = useState(predefinedReasons[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setError('');
    let finalReason = selectedReason;
    if (selectedReason.startsWith('Other')) {
      finalReason = customReason.trim() || 'Deleted by user';
    }

    setIsSubmitting(true);
    try {
      await onConfirm(application.id, finalReason);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gray-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-rose-600">
            <div className="p-2 bg-rose-50 rounded-lg">
              <Trash2 className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Delete Application</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p>
              Are you sure you want to remove <strong>{application.companyName}</strong> (
              {application.jobRole})? The application will be deleted, but your status history
              timeline will be permanently archived for audit tracking.
            </p>
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Reason for Deletion *
            </label>
            <select
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            >
              {predefinedReasons.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>

          {selectedReason.startsWith('Other') && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Specify Reason
              </label>
              <textarea
                rows={2}
                placeholder="Enter details for the deletion..."
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
              />
            </div>
          )}

          <div className="pt-2 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold shadow-sm disabled:opacity-50 transition"
            >
              {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
