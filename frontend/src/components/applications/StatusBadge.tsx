import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ApplicationStatus } from '../../types';
import { ChevronDown } from 'lucide-react';

interface StatusBadgeProps {
  status: ApplicationStatus;
  onStatusChange?: (newStatus: ApplicationStatus) => void;
  isInteractive?: boolean;
}

const statusConfig: Record<
  ApplicationStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  SAVED: {
    label: 'Saved',
    bg: 'bg-gray-100',
    text: 'text-gray-800',
    dot: 'bg-gray-500',
  },
  APPLIED: {
    label: 'Applied',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    dot: 'bg-blue-600',
  },
  ONLINE_ASSESSMENT: {
    label: 'Assessment',
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    dot: 'bg-purple-600',
  },
  INTERVIEW: {
    label: 'Interview',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  OFFER: {
    label: 'Offer',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
  },
  REJECTED: {
    label: 'Rejected',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
  },
};

const allStatuses: ApplicationStatus[] = [
  'SAVED',
  'APPLIED',
  'ONLINE_ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
];

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  onStatusChange,
  isInteractive = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const config = statusConfig[status] || statusConfig.APPLIED;

  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const dropdownHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldOpenUp = spaceBelow < dropdownHeight && rect.top > dropdownHeight;

    const top = shouldOpenUp ? rect.top - dropdownHeight - 4 : rect.bottom + 4;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - 184));

    setDropdownPosition({ top, left });
  };

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  if (!isInteractive || !onStatusChange) {
    return (
      <span
        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${config.bg} ${config.text} border border-transparent`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${config.dot} mr-1.5`}></span>
        {config.label}
      </span>
    );
  }

  return (
    <div className="relative inline-block text-left">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!isOpen) {
            updatePosition();
          }
          setIsOpen(!isOpen);
        }}
        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${config.bg} ${config.text} hover:opacity-85 border border-transparent transition cursor-pointer select-none`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${config.dot} mr-1.5`}></span>
        <span>{config.label}</span>
        <ChevronDown className="w-3.5 h-3.5 ml-1 opacity-70" />
      </button>

      {isOpen &&
        dropdownPosition &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: `${dropdownPosition.top}px`,
              left: `${dropdownPosition.left}px`,
              zIndex: 9999,
            }}
            className="w-44 rounded-xl shadow-xl bg-white border border-gray-200 divide-y divide-gray-100 focus:outline-none py-1 animate-in fade-in duration-100"
          >
            {allStatuses.map((s) => {
              const itemConfig = statusConfig[s];
              const isSelected = s === status;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    onStatusChange(s);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition ${
                    isSelected ? 'font-bold bg-indigo-50/50 text-indigo-700' : 'text-gray-700'
                  }`}
                >
                  <span className="flex items-center space-x-2">
                    <span className={`w-2 h-2 rounded-full ${itemConfig.dot}`}></span>
                    <span>{itemConfig.label}</span>
                  </span>
                  {isSelected && <span className="text-indigo-600 text-xs font-bold">✓</span>}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};
