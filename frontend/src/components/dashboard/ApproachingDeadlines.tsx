import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Calendar, CheckCircle2, ChevronRight, Clock } from 'lucide-react';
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

      // Overdue (deadline < today) OR within next 7 days
      return deadlineDate <= sevenDaysFromNow;
    })
    .sort((a, b) => {
      const dateA = new Date(a.deadline!).getTime();
      const dateB = new Date(b.deadline!).getTime();
      return dateA - dateB;
    });

  const getDeadlineBadge = (deadlineStr: string) => {
    const deadlineDate = new Date(deadlineStr);
    deadlineDate.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
          <AlertCircle className="w-3 h-3 text-red-600" />
          Overdue by {Math.abs(diffDays)} {Math.abs(diffDays) === 1 ? 'day' : 'days'}
        </span>
      );
    }
    if (diffDays === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
          <Clock className="w-3 h-3 text-amber-600" />
          Due Today
        </span>
      );
    }
    if (diffDays === 1) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="w-3 h-3 text-amber-500" />
          Due Tomorrow
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
        <Calendar className="w-3 h-3 text-blue-500" />
        Due in {diffDays} days
      </span>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-indigo-600" />
          <h3 className="font-semibold text-slate-800">Approaching Deadlines</h3>
        </div>
        <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
          Next 7 Days
        </span>
      </div>

      <div className="p-4 flex-1 divide-y divide-slate-100 overflow-y-auto max-h-[360px]">
        {urgentApplications.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-2" />
            <p className="text-sm font-medium text-slate-700">All caught up!</p>
            <p className="text-xs text-slate-400 mt-0.5">
              No approaching deadlines in the next 7 days.
            </p>
          </div>
        ) : (
          urgentApplications.map((app) => (
            <div key={app.id} className="py-3 flex items-center justify-between gap-4 first:pt-1 last:pb-1">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    to={`/applications/${app.id}`}
                    className="font-medium text-slate-900 hover:text-indigo-600 truncate transition-colors"
                  >
                    {app.companyName}
                  </Link>
                  <StatusBadge
                    status={app.status}
                    isInteractive={!!onStatusChange}
                    onStatusChange={onStatusChange ? (newStatus) => onStatusChange(app.id, newStatus) : undefined}
                  />
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">{app.jobRole}</p>
                <div className="mt-1 flex items-center gap-2">
                  {getDeadlineBadge(app.deadline!)}
                  <span className="text-xs text-slate-400">({formatDate(app.deadline)})</span>
                </div>
              </div>

              <Link
                to={`/applications/${app.id}`}
                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors"
                title="View application"
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          ))
        )}
      </div>

      <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
        <Link
          to="/applications"
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors inline-flex items-center gap-1"
        >
          View all applications in tracker
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};
