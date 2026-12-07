import React, { useEffect, useState } from 'react';
import { ArrowRight, MessageSquare, Tag } from 'lucide-react';
import { Application, ApplicationStatus } from '../../types';
import { StatusBadge } from './StatusBadge';
import { Button, Input, Modal, Select, Textarea } from '../ui';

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
  const [newStatus, setNewStatus] = useState<ApplicationStatus>(application?.status ?? 'APPLIED');
  const [notes, setNotes] = useState('');
  const [emailReference, setEmailReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && application) {
      setNewStatus(application.status);
      setNotes('');
      setEmailReference('');
      setError('');
    }
  }, [isOpen, application]);

  if (!isOpen || !application) return null;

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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Application Stage"
      description={`${application.companyName} — ${application.jobRole}`}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="status-transition-form" loading={isSubmitting}>
            {isSubmitting ? 'Updating...' : 'Confirm Stage Change'}
          </Button>
        </>
      }
    >
      <form id="status-transition-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-status-rejected text-xs font-medium">
            {error}
          </div>
        )}

        <div className="p-3.5 bg-surface-container-low rounded-xl border border-line flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-muted block mb-1">Current Stage</span>
            <StatusBadge status={application.status} />
          </div>
          <ArrowRight className="w-4 h-4 text-subtle shrink-0" />
          <div className="text-right">
            <span className="text-[11px] font-medium text-muted block mb-1">Target Stage</span>
            <StatusBadge status={newStatus} />
          </div>
        </div>

        <Select
          label="Select New Stage *"
          value={newStatus}
          onChange={(e) => setNewStatus(e.target.value as ApplicationStatus)}
        >
          {statusOptions.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-zinc-800">
            <MessageSquare className="w-3.5 h-3.5 text-subtle" />
            <span>Transition Notes / Updates</span>
          </label>
          <Textarea
            rows={2}
            placeholder="e.g. Cleared technical screen; received invitation for final interview"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <Input
          label="Email / Portal Reference (Optional)"
          leftIcon={Tag}
          type="text"
          placeholder="e.g. Email from recruiter / Workday invite"
          value={emailReference}
          onChange={(e) => setEmailReference(e.target.value)}
        />
      </form>
    </Modal>
  );
};
