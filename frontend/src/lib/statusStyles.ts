import { ApplicationStatus } from '../types';

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  ONLINE_ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

export const STATUS_DOT: Record<ApplicationStatus, string> = {
  SAVED: 'bg-status-saved',
  APPLIED: 'bg-status-applied',
  ONLINE_ASSESSMENT: 'bg-status-assessment',
  INTERVIEW: 'bg-status-interview',
  OFFER: 'bg-status-offer',
  REJECTED: 'bg-status-rejected',
  WITHDRAWN: 'bg-status-withdrawn',
};

export const STATUS_BADGE: Record<ApplicationStatus, string> = {
  SAVED: 'bg-zinc-100 text-zinc-700',
  APPLIED: 'bg-blue-50 text-blue-700',
  ONLINE_ASSESSMENT: 'bg-violet-50 text-violet-700',
  INTERVIEW: 'bg-amber-50 text-amber-800',
  OFFER: 'bg-emerald-50 text-emerald-800',
  REJECTED: 'bg-rose-50 text-rose-700',
  WITHDRAWN: 'bg-zinc-100 text-zinc-600',
};
