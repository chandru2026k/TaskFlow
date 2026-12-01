import React, { useState } from 'react';
import { 
  CheckSquare, Calendar, User, ArrowUpDown, ChevronDown, 
  Clock, Tag, CheckCircle2, Circle
} from 'lucide-react';
import { format, isPast, parseISO } from 'date-fns';
import { useTheme } from '../context/ThemeContext';

export default function ProjectListView({ columns = [], onSelectTask }) {
  const { theme } = useTheme();
  const [sortField, setSortField] = useState('due_date');
  const [sortAsc, setSortAsc] = useState(true);

  const isLight = theme === 'light';

  const allTasks = columns.flatMap(col => 
    (col.tasks || []).map(t => ({
      ...t,
      column_title: col.title,
      column_color: col.color
    }))
  );

  const sortedTasks = [...allTasks].sort((a, b) => {
    let valA = a[sortField] || '';
    let valB = b[sortField] || '';

    if (sortField === 'priority') {
      const pWeights = { urgent: 4, high: 3, medium: 2, low: 1 };
      valA = pWeights[a.priority] || 0;
      valB = pWeights[b.priority] || 0;
    }

    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div style={{ flex: 1, padding: '24px 28px', overflowY: 'auto' }}>
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-card)',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: isLight ? '0 1px 3px rgba(0,0,0,0.05)' : 'none'
      }}>
        {/* Table header */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '2.5fr 1.2fr 1fr 1fr 1.2fr',
          padding: '12px 18px',
          background: isLight ? '#f1f5f9' : '#111827',
          borderBottom: '1px solid var(--border-divider)',
          fontSize: '0.76rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          color: 'var(--text-dim)'
        }}>
          <div onClick={() => toggleSort('title')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>Task Title</span>
            <ArrowUpDown size={12} />
          </div>
          <div onClick={() => toggleSort('column_title')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>Status / Stage</span>
            <ArrowUpDown size={12} />
          </div>
          <div onClick={() => toggleSort('priority')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>Priority</span>
            <ArrowUpDown size={12} />
          </div>
          <div onClick={() => toggleSort('assignee_name')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>Assignee</span>
            <ArrowUpDown size={12} />
          </div>
          <div onClick={() => toggleSort('due_date')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span>Due Date</span>
            <ArrowUpDown size={12} />
          </div>
        </div>

        {/* Task Rows */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {sortedTasks.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
              No tasks created yet in this project.
            </div>
          ) : (
            sortedTasks.map(task => {
              const isOverdue = task.due_date && isPast(parseISO(task.due_date)) && !task.due_date.includes('2099');

              return (
                <div
                  key={task.id}
                  onClick={() => onSelectTask(task.id)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '2.5fr 1.2fr 1fr 1fr 1.2fr',
                    padding: '12px 18px',
                    borderBottom: '1px solid var(--border-divider)',
                    alignItems: 'center',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                    background: 'var(--bg-card)'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = isLight ? '#f8fafc' : '#131b2e'}
                  onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-card)'}
                >
                  {/* Title & tags */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, paddingRight: '12px' }}>
                    <Circle size={10} color={task.column_color || '#3b82f6'} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {task.title}
                    </span>
                    {task.labels && task.labels.map(l => (
                      <span
                        key={l.id}
                        style={{
                          fontSize: '0.65rem',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          background: `${l.color}20`,
                          color: l.color,
                          flexShrink: 0
                        }}
                      >
                        {l.name}
                      </span>
                    ))}
                  </div>

                  {/* Column / Stage */}
                  <div>
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      background: isLight ? '#f1f5f9' : '#1a2234',
                      color: 'var(--text-secondary)',
                      border: `1px solid ${isLight ? '#e2e8f0' : '#28354f'}`
                    }}>
                      {task.column_title}
                    </span>
                  </div>

                  {/* Priority */}
                  <div>
                    <span className={`badge badge-${task.priority}`}>
                      {task.priority}
                    </span>
                  </div>

                  {/* Assignee */}
                  <div>
                    {task.assignee_name ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          background: task.assignee_color || '#4f46e5',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontSize: '0.68rem',
                          fontWeight: 700
                        }}>
                          {task.assignee_name.charAt(0).toUpperCase()}
                        </div>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {task.assignee_name.split(' ')[0]}
                        </span>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Unassigned</span>
                    )}
                  </div>

                  {/* Due Date */}
                  <div>
                    {task.due_date ? (
                      <span style={{
                        fontSize: '0.8rem',
                        color: isOverdue ? '#f43f5e' : 'var(--text-secondary)',
                        fontWeight: isOverdue ? 600 : 400
                      }}>
                        {format(parseISO(task.due_date), 'MMM d, yyyy')}
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>No due date</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
