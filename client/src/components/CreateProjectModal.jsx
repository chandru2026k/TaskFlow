import React, { useState } from 'react';
import axios from 'axios';
import { X, FolderPlus } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function CreateProjectModal({ onClose, onProjectCreated }) {
  const { theme } = useTheme();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isLight = theme === 'light';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError('');
    try {
      const res = await axios.post('/api/projects', {
        name: name.trim(),
        description: description.trim()
      });
      if (onProjectCreated) onProjectCreated(res.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create project');
    } finally {
      setLoading(false);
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
            <FolderPlus size={18} color="#6366f1" />
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Create New Project
            </h3>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-dim)' }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {error && (
            <div style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#dc2626',
              fontSize: '0.85rem'
            }}>
              {error}
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Project Name *
            </label>
            <input
              autoFocus
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Mobile App Redesign or Q4 Marketing"
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                borderRadius: '8px',
                padding: '10px 12px',
                fontSize: '0.9rem',
                outline: 'none',
                color: 'var(--text-primary)'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Project Summary / Goals
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Brief overview of what this project aims to achieve..."
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                borderRadius: '8px',
                padding: '10px 12px',
                fontSize: '0.88rem',
                outline: 'none',
                color: 'var(--text-primary)',
                resize: 'none'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 16px',
                color: 'var(--text-secondary)',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: 600
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim()}
              style={{
                padding: '10px 20px',
                background: '#4f46e5',
                color: '#fff',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: 600,
                opacity: (loading || !name.trim()) ? 0.6 : 1
              }}
            >
              {loading ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
