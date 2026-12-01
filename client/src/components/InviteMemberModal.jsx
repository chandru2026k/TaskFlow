import React, { useState } from 'react';
import axios from 'axios';
import { X, UserPlus, Search, Check, Shield } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function InviteMemberModal({ projectId, existingMembers = [], onClose, onMemberAdded }) {
  const { theme } = useTheme();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [role, setRole] = useState('member');
  const [statusMessage, setStatusMessage] = useState('');

  const isLight = theme === 'light';

  const searchUsers = async (q) => {
    setQuery(q);
    if (!q.trim()) {
      setUsers([]);
      return;
    }
    setLoading(true);
    try {
      const res = await axios.get(`/api/auth/users?q=${encodeURIComponent(q)}`);
      const existingIds = new Set(existingMembers.map(m => m.id));
      setUsers(res.data.filter(u => !existingIds.has(u.id)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleInviteUser = async (userId, email) => {
    setStatusMessage('');
    try {
      const res = await axios.post(`/api/projects/${projectId}/members`, {
        userId,
        email,
        role
      });
      if (onMemberAdded) onMemberAdded(res.data);
      setStatusMessage('Member added successfully!');
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err) {
      setStatusMessage(err.response?.data?.error || 'Failed to add member');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '480px' }}
      >
        <div style={{
          padding: '18px 24px',
          borderBottom: '1px solid var(--border-divider)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: isLight ? '#f8fafc' : '#131b2e'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UserPlus size={18} color="#6366f1" />
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Add Team Members
            </h3>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-dim)' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '24px' }}>
          {statusMessage && (
            <div style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: statusMessage.includes('success') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: statusMessage.includes('success') ? '#059669' : '#dc2626',
              fontSize: '0.85rem',
              marginBottom: '16px'
            }}>
              {statusMessage}
            </div>
          )}

          {/* Role selector */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Assign Role
            </label>
            <select
              value={role}
              onChange={e => setRole(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                borderRadius: '8px',
                padding: '9px 12px',
                fontSize: '0.88rem',
                outline: 'none',
                color: 'var(--text-primary)'
              }}
            >
              <option value="member">Member (Can edit tasks and comment)</option>
              <option value="admin">Admin (Can configure project settings)</option>
            </select>
          </div>

          {/* Search team directory */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Search Registered Colleagues
            </label>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'var(--bg-input)',
              border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
              borderRadius: '8px',
              padding: '9px 12px'
            }}>
              <Search size={16} color="var(--text-dim)" />
              <input
                type="text"
                value={query}
                onChange={e => searchUsers(e.target.value)}
                placeholder="Type name or email..."
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: '0.88rem',
                  color: 'var(--text-primary)',
                  width: '100%'
                }}
              />
            </div>
          </div>

          {/* User Results */}
          <div style={{ maxHeight: '180px', overflowY: 'auto', marginBottom: '20px' }}>
            {users.map(u => (
              <div
                key={u.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: isLight ? '#f1f5f9' : '#131b2e',
                  marginBottom: '6px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    background: u.avatar_color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.75rem'
                  }}>
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{u.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{u.email}</div>
                  </div>
                </div>

                <button
                  onClick={() => handleInviteUser(u.id, null)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    background: '#4f46e5',
                    color: '#fff',
                    fontSize: '0.8rem',
                    fontWeight: 600
                  }}
                >
                  Add
                </button>
              </div>
            ))}
          </div>

          {/* Or by direct email */}
          <div style={{ borderTop: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`, paddingTop: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Or invite by Email
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="email"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
                placeholder="colleague@taskflow.dev"
                style={{
                  flex: 1,
                  background: 'var(--bg-input)',
                  border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                  borderRadius: '8px',
                  padding: '9px 12px',
                  fontSize: '0.88rem',
                  outline: 'none',
                  color: 'var(--text-primary)'
                }}
              />
              <button
                type="button"
                onClick={() => handleInviteUser(null, emailInput)}
                disabled={!emailInput.trim()}
                style={{
                  padding: '9px 16px',
                  background: '#3b82f6',
                  color: '#fff',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  opacity: !emailInput.trim() ? 0.5 : 1
                }}
              >
                Invite
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
