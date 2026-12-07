import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { Application, ApplicationStatus } from '../../types';
import { formatDate } from '../../utils/dateUtils';
import { StatusBadge } from '../applications/StatusBadge';

interface ApproachingDeadlinesProps {
  applications: Application[];
  onStatusChange?: (id: string, newStatus: ApplicationStatus) => Promise<void>;
}

export const ApproachingDeadlines: React.FC<ApproachingDeadlinesProps> = ({
  applications,
  onStatusChange,
}) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sevenDaysFromNow = new Date(today);
  sevenDaysFromNow.setDate(today.getDate() + 7);
  sevenDaysFromNow.setHours(23, 59, 59, 999);

  // Filter non-terminal applications that are overdue OR due within 7 days
  const urgentApplications = applications
    .filter((app) => {
      if (!app.deadline) return false;
      if (['OFFER', 'REJECTED', 'WITHDRAWN'].includes(app.status)) return false;

      const deadlineDate = new Date(app.deadline);
      deadlineDate.setHours(0, 0, 0, 0);

      return deadlineDate <= sevenDaysFromNow;
    })
    .sort((a, b) => {
      const dateA = new Date(a.deadline!).getTime();
      const dateB = new Date(b.deadline!).getTime();
      return dateA - dateB;
    });

  const getUrgencyMeta = (deadlineStr: string) => {
    const deadlineDate = new Date(deadlineStr);
    deadlineDate.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        strip: 'bg-status-rejected',
        textClass: 'text-status-rejected',
        icon: AlertTriangle,
        label: `Overdue by ${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'} (${formatDate(deadlineStr)})`,
      };
    }
    if (diffDays === 0) {
      return {
        strip: 'bg-status-interview',
        textClass: 'text-status-interview',
        icon: Clock,
        label: `Due Today (${formatDate(deadlineStr)})`,
      };
    }
    if (diffDays === 1) {
      return {
        strip: 'bg-status-interview',
        textClass: 'text-status-interview',
        icon: Calendar,
        label: `Due Tomorrow (${formatDate(deadlineStr)})`,
      };
    }
    return {
      strip: 'bg-status-applied',
      textClass: 'text-status-applied',
      icon: Calendar,
      label: `Due in ${diffDays} days (${formatDate(deadlineStr)})`,
    };
  };

  return (
    <div className="bg-surface rounded-xl border border-line shadow-card p-6 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-4 gap-2">
          <h2 className="text-title text-ink">Approaching Deadlines</h2>
          <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-muted text-xs font-medium shrink-0">
            Next 7 Days
          </span>
        </div>

        {urgentApplications.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-status-offer mb-2.5 opacity-80" />
            <p className="text-sm font-medium text-ink">All caught up!</p>
            <p className="text-xs text-muted mt-0.5">
              No approaching deadlines in the next 7 days.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-0.5">
            {urgentApplications.map((app) => {
              const urgency = getUrgencyMeta(app.deadline!);
              const UrgencyIcon = urgency.icon;
              return (
                <div
                  key={app.id}
                  className="relative overflow-hidden rounded-xl border border-line bg-surface p-3.5 pl-4 hover:bg-surface-container-low transition-colors duration-150"
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1 ${urgency.strip}`} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/applications/${app.id}`}
                        className="text-sm font-medium text-ink hover:text-brand-600 transition-colors block truncate"
                      >
                        {app.companyName}
                      </Link>
                      <p className="text-xs text-muted truncate mt-0.5">{app.jobRole}</p>
                    </div>

                    <div className="shrink-0">
                      <StatusBadge
                        status={app.status}
                        isInteractive={!!onStatusChange}
                        onStatusChange={
                          onStatusChange
                            ? (newStatus) => onStatusChange(app.id, newStatus)
                            : undefined
                        }
                      />
                    </div>
                  </div>

                  <div className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${urgency.textClass}`}>
                    <UrgencyIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{urgency.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-line">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors duration-150"
        >
          <span>View all applications in tracker</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};
