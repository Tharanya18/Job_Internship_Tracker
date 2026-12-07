import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Application } from '../../types';
import { Button, Modal, Select, Textarea } from '../ui';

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
  const [selectedReason, setSelectedReason] = useState(predefinedReasons[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedReason(predefinedReasons[0]);
      setCustomReason('');
      setError('');
    }
  }, [isOpen, application]);

  if (!isOpen || !application) return null;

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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Application"
      description={`${application.companyName} — ${application.jobRole}`}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="danger" loading={isSubmitting} onClick={handleConfirm}>
            {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex gap-2.5">
          <AlertTriangle className="w-4 h-4 text-status-interview shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Are you sure you want to remove <strong>{application.companyName}</strong> (
            {application.jobRole})? The application will be removed, while status history
            records remain archived for audit tracking.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-status-rejected text-xs font-medium">
            {error}
          </div>
        )}

        <Select
          label="Reason for Deletion *"
          value={selectedReason}
          onChange={(e) => setSelectedReason(e.target.value)}
        >
          {predefinedReasons.map((reason) => (
            <option key={reason} value={reason}>
              {reason}
            </option>
          ))}
        </Select>

        {selectedReason.startsWith('Other') && (
          <Textarea
            label="Specify Reason"
            rows={2}
            placeholder="Enter details for the deletion..."
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
          />
        )}
      </div>
    </Modal>
  );
};
