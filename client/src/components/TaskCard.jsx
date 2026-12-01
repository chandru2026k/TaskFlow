import React from 'react';
import { 
  Calendar, MessageSquare, CheckSquare, Tag
} from 'lucide-react';
import { format, isPast, parseISO } from 'date-fns';
import { useTheme } from '../context/ThemeContext';

export default function TaskCard({ task, onClick, onDragStart, onDragOver, onDrop }) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const isOverdue = task.due_date && isPast(parseISO(task.due_date)) && !task.due_date.includes('2099');
  const hasChecklist = task.total_checklists > 0;
  const isChecklistComplete = hasChecklist && task.completed_checklists === task.total_checklists;

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, task)}
      onDragOver={(e) => onDragOver(e)}
      onDrop={(e) => onDrop(e, task)}
      onClick={onClick}
      className="glass-card"
      style={{
        padding: '14px',
        marginBottom: '10px',
        cursor: 'grab',
        position: 'relative',
        userSelect: 'none',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-card)',
        borderRadius: '12px',
        boxShadow: isLight ? '0 1px 3px rgba(0,0,0,0.06)' : '0 4px 12px rgba(0,0,0,0.2)'
      }}
    >
      {/* Labels bar */}
      {task.labels && task.labels.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
          {task.labels.map(l => (
            <span
              key={l.id}
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '4px',
                background: `${l.color}${isLight ? '18' : '25'}`,
                color: l.color,
                border: `1px solid ${l.color}${isLight ? '35' : '40'}`,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Tag size={10} />
              {l.name}
            </span>
          ))}
        </div>
      )}

      {/* Priority & Assignee Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span className={`badge badge-${task.priority}`}>
          {task.priority}
        </span>

        {task.assignee_name && (
          <div
            title={`Assigned to ${task.assignee_name}`}
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              background: task.assignee_color || '#3b82f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#fff',
              border: `2px solid ${isLight ? '#ffffff' : '#131b2e'}`
            }}
          >
            {task.assignee_name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      {/* Title with crisp high contrast */}
      <h4 style={{
        fontSize: '0.92rem',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: task.description ? '6px' : '10px',
        lineHeight: 1.4
      }}>
        {task.title}
      </h4>

      {/* Snippet Description */}
      {task.description && (
        <p style={{
          fontSize: '0.8rem',
          color: 'var(--text-secondary)',
          lineHeight: 1.45,
          marginBottom: '10px',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden'
        }}>
          {task.description}
        </p>
      )}

      {/* Subtask checklist progress preview */}
      {hasChecklist && (
        <div style={{ marginBottom: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: isChecklistComplete ? '#059669' : 'var(--text-secondary)', marginBottom: '4px', fontWeight: 600 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <CheckSquare size={12} />
              Subtasks
            </span>
            <span>{task.completed_checklists}/{task.total_checklists}</span>
          </div>
          <div style={{ width: '100%', height: '5px', background: isLight ? '#e2e8f0' : '#1e293b', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{
              width: `${(task.completed_checklists / task.total_checklists) * 100}%`,
              height: '100%',
              background: isChecklistComplete ? '#10b981' : '#3b82f6',
              borderRadius: '999px'
            }} />
          </div>
        </div>
      )}

      {/* Footer Details: Due Date & Comments */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.75rem',
        color: 'var(--text-dim)',
        borderTop: `1px solid ${isLight ? '#f1f5f9' : 'rgba(255, 255, 255, 0.05)'}`,
        paddingTop: '8px',
        marginTop: '6px'
      }}>
        {task.due_date ? (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            color: isOverdue ? '#e11d48' : 'var(--text-secondary)',
            fontWeight: isOverdue ? 700 : 500
          }}>
            <Calendar size={13} />
            <span>{format(parseISO(task.due_date), 'MMM d')}</span>
          </div>
        ) : (
          <span />
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {task.comment_count > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              <MessageSquare size={13} />
              <span>{task.comment_count}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
