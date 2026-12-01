import React, { useState } from 'react';
import TaskCard from './TaskCard';
import { Plus } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function KanbanColumn({ 
  column, 
  onAddTask, 
  onSelectTask, 
  onDragStart, 
  onDragOver, 
  onDrop,
  onDropOnColumn 
}) {
  const { theme } = useTheme();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  const isLight = theme === 'light';

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddTask(column.id, newTitle.trim());
    setNewTitle('');
    setQuickAddOpen(false);
  };

  return (
    <div
      onDragOver={(e) => onDragOver(e)}
      onDrop={(e) => onDropOnColumn(e, column.id)}
      style={{
        width: '320px',
        minWidth: '320px',
        background: 'var(--bg-column)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '14px',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: 'calc(100vh - 160px)',
        boxShadow: isLight ? '0 1px 3px rgba(0,0,0,0.05)' : '0 4px 12px rgba(0,0,0,0.2)'
      }}
    >
      {/* Column Header */}
      <div style={{
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid var(--border-divider)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            background: column.color || '#3b82f6'
          }} />
          <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {column.title}
          </h3>
          <span style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            background: isLight ? '#e2e8f0' : '#192233',
            color: 'var(--text-secondary)',
            padding: '2px 7px',
            borderRadius: '9999px'
          }}>
            {column.tasks ? column.tasks.length : 0}
          </span>
        </div>

        <button
          onClick={() => setQuickAddOpen(true)}
          style={{
            padding: '4px',
            borderRadius: '6px',
            color: 'var(--text-secondary)',
            background: 'transparent'
          }}
          title="Add task to column"
        >
          <Plus size={16} />
        </button>
      </div>

      {/* Task List Container */}
      <div style={{
        padding: '12px',
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {quickAddOpen && (
          <form
            onSubmit={handleQuickSubmit}
            style={{
              marginBottom: '12px',
              background: 'var(--bg-card)',
              border: '1px solid #3b82f6',
              borderRadius: '10px',
              padding: '10px',
              boxShadow: isLight ? '0 4px 6px -1px rgba(0,0,0,0.1)' : 'none'
            }}
          >
            <input
              autoFocus
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="What needs to be done?"
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                outline: 'none',
                marginBottom: '8px'
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                style={{
                  fontSize: '0.75rem',
                  padding: '4px 8px',
                  color: 'var(--text-dim)',
                  borderRadius: '4px'
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  fontSize: '0.75rem',
                  padding: '4px 10px',
                  background: '#4f46e5',
                  color: '#fff',
                  borderRadius: '4px',
                  fontWeight: 600
                }}
              >
                Add Card
              </button>
            </div>
          </form>
        )}

        {column.tasks && column.tasks.map(task => (
          <TaskCard
            key={task.id}
            task={task}
            onClick={() => onSelectTask(task.id)}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDrop={onDrop}
          />
        ))}

        {column.tasks && column.tasks.length === 0 && !quickAddOpen && (
          <div
            onClick={() => setQuickAddOpen(true)}
            style={{
              flex: 1,
              minHeight: '100px',
              border: `2px dashed ${isLight ? '#cbd5e1' : '#1e293b'}`,
              borderRadius: '10px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              color: 'var(--text-dim)',
              fontSize: '0.8rem',
              cursor: 'pointer'
            }}
          >
            <Plus size={16} />
            <span>Drop tasks here or click to add</span>
          </div>
        )}
      </div>
    </div>
  );
}
