import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, Clock, ExternalLink } from 'lucide-react';
import { Notification } from '../../types';
import { trackerService } from '../../services/trackerService';
import { formatDateTime } from '../../utils/dateUtils';

interface NotificationPopoverProps {
  variant?: 'sidebar' | 'icon';
}

export const NotificationPopover: React.FC<NotificationPopoverProps> = ({
  variant = 'sidebar',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({
    left: 16,
    top: 64,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const [list, count] = await Promise.all([
        trackerService.getNotifications(),
        trackerService.getUnreadNotificationCount(),
      ]);
      setNotifications(list);
      setUnreadCount(count);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    window.addEventListener('gmail:updated', loadNotifications);
    return () => {
      clearInterval(interval);
      window.removeEventListener('gmail:updated', loadNotifications);
    };
  }, []);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const panelWidth = Math.min(384, window.innerWidth - 24);

    if (variant === 'sidebar' && window.innerWidth >= 768) {
      const left = Math.min(rect.right + 12, window.innerWidth - panelWidth - 16);
      const bottom = Math.max(16, window.innerHeight - rect.bottom);
      setCoords({ left, bottom });
    } else {
      const left = Math.max(12, Math.min(rect.right - panelWidth, window.innerWidth - panelWidth - 12));
      const top = rect.bottom + 8;
      setCoords({ left, top });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleResize = () => updatePosition();
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, variant]);

  const handleToggle = () => {
    const next = !isOpen;
    if (next) {
      updatePosition();
      loadNotifications();
    }
    setIsOpen(next);
  };

  const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await trackerService.markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await trackerService.markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-label="Open notifications"
          aria-expanded={isOpen}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium active:scale-[0.98] transition-all duration-150 ${
            isOpen
              ? 'bg-surface shadow-card text-ink'
              : 'text-muted hover:bg-surface-container-low hover:text-ink'
          }`}
        >
          <div className="flex items-center gap-3">
            <Bell className="w-[18px] h-[18px]" />
            <span>Notifications</span>
          </div>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 min-w-[22px] text-center rounded-full bg-status-rejected text-white text-xs font-semibold">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-label="Open notifications"
          aria-expanded={isOpen}
          className="relative p-2 text-muted hover:text-ink hover:bg-surface-container-low rounded-xl transition-colors"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-status-rejected rounded-full border-2 border-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              zIndex: 70,
            }}
            className="w-[min(24rem,calc(100vw-24px))] bg-surface rounded-2xl shadow-overlay border border-line overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 border-b border-line flex items-center justify-between bg-surface-container-low/60">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm text-ink">Notifications</h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-100 text-status-rejected">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            {/* List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-line">
              {notifications.length === 0 ? (
                <div className="py-12 text-center px-4">
                  <Bell className="w-8 h-8 text-subtle mx-auto mb-2" />
                  <p className="text-xs font-medium text-ink">No notifications yet</p>
                  <p className="text-[11px] text-muted mt-0.5">
                    You&apos;ll be alerted when deadlines or scheduled reminders approach.
                  </p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 flex items-start justify-between gap-3 transition-colors ${
                      n.isRead ? 'bg-surface hover:bg-surface-container-low/60' : 'bg-brand-50/50 hover:bg-brand-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />
                        )}
                        <h4 className="text-xs font-semibold text-ink truncate">
                          {n.title}
                        </h4>
                      </div>
                      <p className="text-xs text-muted mt-1 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="mt-2 flex items-center gap-3 text-[11px] text-subtle">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDateTime(n.createdAt)}
                        </span>
                        {n.applicationId && (
                          <Link
                            to={`/applications/${n.applicationId}`}
                            onClick={() => setIsOpen(false)}
                            className="font-medium text-brand-600 hover:text-brand-700 flex items-center gap-0.5 transition-colors"
                          >
                            View App
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                        {!n.applicationId && n.reminderId === 'gmail-sync-review' && (
                          <Link
                            to="/gmail"
                            onClick={() => setIsOpen(false)}
                            className="font-medium text-brand-600 hover:text-brand-700 flex items-center gap-0.5 transition-colors"
                          >
                            Review Emails
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                    </div>

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={(e) => handleMarkAsRead(n.id, e)}
                        title="Mark as read"
                        className="p-1 text-muted hover:text-brand-600 hover:bg-surface rounded-md border border-transparent hover:border-line transition-colors shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-2.5 bg-surface-container-low/60 border-t border-line text-center">
              <Link
                to="/reminders"
                onClick={() => setIsOpen(false)}
                className="text-xs font-medium text-muted hover:text-brand-600 transition-colors"
              >
                Manage Reminders & Alerts
              </Link>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
