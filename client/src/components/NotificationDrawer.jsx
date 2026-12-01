import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Bell, Check, Trash2, X, MessageSquare, UserCheck, FolderPlus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function NotificationDrawer({ isOpen, onClose, onSelectTask }) {
  const { socket } = useAuth();
  const { theme } = useTheme();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const isLight = theme === 'light';

  const fetchNotifications = async () => {
    try {
      const res = await axios.get('/api/notifications');
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch (err) {
      console.error('Failed to load notifications', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!socket) return;

    const handleNotification = (notif) => {
      setNotifications(prev => [
        {
          id: Date.now(),
          type: notif.type,
          title: notif.title,
          message: notif.message,
          project_id: notif.project_id || notif.projectId,
          task_id: notif.task_id || notif.taskId,
          is_read: 0,
          created_at: new Date().toISOString()
        },
        ...prev
      ]);
      setUnreadCount(c => c + 1);
    };

    socket.on('notification', handleNotification);

    return () => {
      socket.off('notification', handleNotification);
    };
  }, [socket]);

  const markAllRead = async () => {
    try {
      await axios.post('/api/notifications/mark-read');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const clearAll = async () => {
    try {
      await axios.delete('/api/notifications/clear');
      setNotifications([]);
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const markOneRead = async (id) => {
    try {
      await axios.patch(`/api/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
      setUnreadCount(c => Math.max(0, c - 1));
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 60,
      right: 24,
      width: '380px',
      maxHeight: '520px',
      background: 'var(--bg-modal)',
      border: '1px solid var(--border-card)',
      borderRadius: '16px',
      boxShadow: isLight ? '0 12px 32px rgba(0,0,0,0.12)' : '0 20px 40px rgba(0,0,0,0.6)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 60,
      overflow: 'hidden'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 20px',
        borderBottom: '1px solid var(--border-divider)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: isLight ? '#f8fafc' : '#131b2e'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Bell size={18} color="#6366f1" />
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Notifications
          </h3>
          {unreadCount > 0 && (
            <span style={{
              background: '#ef4444',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: '9999px'
            }}>
              {unreadCount}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              title="Mark all as read"
              style={{ padding: '6px', color: 'var(--text-secondary)', borderRadius: '6px', background: isLight ? '#e2e8f0' : '#1e293b' }}
            >
              <Check size={14} />
            </button>
          )}
          {notifications.length > 0 && (
            <button
              onClick={clearAll}
              title="Clear all notifications"
              style={{ padding: '6px', color: '#ef4444', borderRadius: '6px', background: isLight ? '#e2e8f0' : '#1e293b' }}
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            onClick={onClose}
            style={{ padding: '6px', color: 'var(--text-secondary)', borderRadius: '6px', background: isLight ? '#e2e8f0' : '#1e293b' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
        {notifications.length === 0 ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
            <Bell size={32} style={{ margin: '0 auto 10px', opacity: 0.3 }} />
            No new activity or notifications.
          </div>
        ) : (
          notifications.map(n => {
            let Icon = Bell;
            let iconColor = '#3b82f6';
            if (n.type === 'new_comment') {
              Icon = MessageSquare;
              iconColor = '#10b981';
            } else if (n.type === 'task_assigned') {
              Icon = UserCheck;
              iconColor = '#f59e0b';
            } else if (n.type === 'project_invite') {
              Icon = FolderPlus;
              iconColor = '#8b5cf6';
            }

            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.is_read) markOneRead(n.id);
                  if (n.task_id && onSelectTask) onSelectTask(n.task_id);
                }}
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  marginBottom: '6px',
                  background: n.is_read 
                    ? 'transparent' 
                    : (isLight ? 'rgba(59, 130, 246, 0.08)' : 'rgba(59, 130, 246, 0.12)'),
                  border: n.is_read 
                    ? '1px solid transparent' 
                    : `1px solid ${isLight ? 'rgba(59, 130, 246, 0.25)' : 'rgba(59, 130, 246, 0.3)'}`,
                  cursor: 'pointer',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start',
                  transition: 'background 0.15s ease'
                }}
              >
                <div style={{
                  padding: '8px',
                  borderRadius: '8px',
                  background: isLight ? '#f1f5f9' : '#1a2234',
                  color: iconColor,
                  flexShrink: 0
                }}>
                  <Icon size={16} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '3px' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {n.title}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                      {n.created_at ? formatDistanceToNow(new Date(n.created_at), { addSuffix: true }) : 'Just now'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    {n.message}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
