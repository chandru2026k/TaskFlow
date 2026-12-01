import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import KanbanColumn from './KanbanColumn';
import TaskDetailModal from './TaskDetailModal';
import InviteMemberModal from './InviteMemberModal';
import ProjectListView from './ProjectListView';
import confetti from 'canvas-confetti';
import { 
  Users, Plus, Share2, Filter, Sparkles, CheckCircle2, 
  Layers, Clock, BarChart3, AlertCircle, Kanban, List, Search
} from 'lucide-react';

export default function ProjectBoard({ projectId, onProjectDeleted }) {
  const { user, socket } = useAuth();
  const { theme } = useTheme();
  const [project, setProject] = useState(null);
  const [columns, setColumns] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [draggingTask, setDraggingTask] = useState(null);
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'list'

  const isLight = theme === 'light';

  const fetchProjectData = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`/api/projects/${projectId}`);
      setProject(res.data);
      setColumns(res.data.columns || []);
      setMembers(res.data.members || []);
    } catch (err) {
      console.error('Failed to load project board', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId) {
      fetchProjectData();
    }
  }, [projectId]);

  // Real-time socket room listeners
  useEffect(() => {
    if (!socket || !projectId) return;

    socket.emit('join_project', projectId);

    const handleTaskCreated = (newTask) => {
      setColumns(prev => prev.map(col => {
        if (col.id === newTask.column_id) {
          const exists = col.tasks.some(t => t.id === newTask.id);
          if (exists) return col;
          return { ...col, tasks: [...col.tasks, newTask] };
        }
        return col;
      }));
    };

    const handleTaskUpdated = (updatedTask) => {
      setColumns(prev => prev.map(col => {
        const hasTask = col.tasks.some(t => t.id === updatedTask.id);
        if (hasTask) {
          if (col.id === updatedTask.column_id) {
            return {
              ...col,
              tasks: col.tasks.map(t => t.id === updatedTask.id ? updatedTask : t)
            };
          } else {
            return {
              ...col,
              tasks: col.tasks.filter(t => t.id !== updatedTask.id)
            };
          }
        } else if (col.id === updatedTask.column_id) {
          return {
            ...col,
            tasks: [...col.tasks, updatedTask]
          };
        }
        return col;
      }));
    };

    const handleTaskMoved = ({ taskId, sourceColumnId, targetColumnId, newPosition, task }) => {
      setColumns(prev => {
        let taskObj = task;
        const newCols = prev.map(col => {
          if (col.id === sourceColumnId) {
            const found = col.tasks.find(t => t.id === taskId);
            if (found && !taskObj) taskObj = found;
            return {
              ...col,
              tasks: col.tasks.filter(t => t.id !== taskId)
            };
          }
          return col;
        });

        return newCols.map(col => {
          if (col.id === targetColumnId) {
            const filtered = col.tasks.filter(t => t.id !== taskId);
            const updatedTasks = [...filtered];
            const insertIndex = Math.min(newPosition, updatedTasks.length);
            updatedTasks.splice(insertIndex, 0, taskObj || task);
            return { ...col, tasks: updatedTasks };
          }
          return col;
        });
      });
    };

    const handleTaskDeleted = ({ taskId, columnId }) => {
      setColumns(prev => prev.map(col => ({
        ...col,
        tasks: col.tasks.filter(t => t.id !== taskId)
      })));
    };

    const handleMemberAdded = ({ member }) => {
      setMembers(prev => {
        if (prev.some(m => m.id === member.id)) return prev;
        return [...prev, member];
      });
    };

    socket.on('task_created', handleTaskCreated);
    socket.on('task_updated', handleTaskUpdated);
    socket.on('task_moved', handleTaskMoved);
    socket.on('task_deleted', handleTaskDeleted);
    socket.on('member_added', handleMemberAdded);

    return () => {
      socket.emit('leave_project', projectId);
      socket.off('task_created', handleTaskCreated);
      socket.off('task_updated', handleTaskUpdated);
      socket.off('task_moved', handleTaskMoved);
      socket.off('task_deleted', handleTaskDeleted);
      socket.off('member_added', handleMemberAdded);
    };
  }, [socket, projectId]);

  // Create new task
  const handleAddTask = async (columnId, title) => {
    try {
      await axios.post('/api/tasks', {
        project_id: projectId,
        column_id: columnId,
        title,
        priority: 'medium'
      });
    } catch (err) {
      console.error('Failed to create task', err);
    }
  };

  // Drag and Drop handlers
  const handleDragStart = (e, task) => {
    setDraggingTask(task);
    e.dataTransfer.setData('text/plain', JSON.stringify({ taskId: task.id, columnId: task.column_id }));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDropOnColumn = async (e, targetColumnId) => {
    e.preventDefault();
    if (!draggingTask) return;

    const sourceColumnId = draggingTask.column_id;
    const taskId = draggingTask.id;

    const targetCol = columns.find(c => c.id === targetColumnId);
    if (targetCol && targetCol.title.toLowerCase().includes('done')) {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 }
      });
    }

    try {
      await axios.post('/api/tasks/move', {
        taskId,
        sourceColumnId,
        targetColumnId,
        newPosition: 0,
        project_id: projectId
      });
    } catch (err) {
      console.error('Move error', err);
    } finally {
      setDraggingTask(null);
    }
  };

  const handleDropOnTask = async (e, targetTask) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggingTask || draggingTask.id === targetTask.id) return;

    const sourceColumnId = draggingTask.column_id;
    const targetColumnId = targetTask.column_id;
    const taskId = draggingTask.id;

    try {
      await axios.post('/api/tasks/move', {
        taskId,
        sourceColumnId,
        targetColumnId,
        newPosition: targetTask.position || 0,
        project_id: projectId
      });
    } catch (err) {
      console.error('Move error', err);
    } finally {
      setDraggingTask(null);
    }
  };

  if (loading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: '#94a3b8' }}>Loading project board...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{ flex: 1, padding: '40px', textAlign: 'center', color: '#64748b' }}>
        Project not found or you do not have permission to view it.
      </div>
    );
  }

  // Filter columns based on controls & search query
  const filteredColumns = columns.map(col => ({
    ...col,
    tasks: col.tasks.filter(t => {
      const matchAssignee = filterAssignee === 'all' || 
        (filterAssignee === 'unassigned' ? !t.assignee_id : t.assignee_id === parseInt(filterAssignee, 10));
      const matchPriority = filterPriority === 'all' || t.priority === filterPriority;
      const matchQuery = !searchQuery.trim() || 
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchAssignee && matchPriority && matchQuery;
    })
  }));

  const totalTasks = columns.reduce((acc, c) => acc + (c.tasks ? c.tasks.length : 0), 0);
  const doneTasks = columns.filter(c => c.title.toLowerCase().includes('done'))
                           .reduce((acc, c) => acc + (c.tasks ? c.tasks.length : 0), 0);
  const progressPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Board Header */}
      <div style={{
        padding: '18px 28px',
        borderBottom: '1px solid var(--border-subtle)',
        background: isLight ? '#ffffff' : '#0b101c',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              {project.name}
            </h1>
            <span style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: '6px',
              background: isLight ? '#f1f5f9' : '#1e293b',
              color: 'var(--text-secondary)',
              border: `1px solid ${isLight ? '#e2e8f0' : '#334155'}`
            }}>
              {project.role}
            </span>
          </div>
          {project.description && (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              {project.description}
            </p>
          )}
        </div>

        {/* Action Controls & Team Members */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Progress bar pill */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: isLight ? '#f8fafc' : '#131b2e',
            border: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`,
            borderRadius: '9999px',
            padding: '5px 14px'
          }}>
            <div style={{
              width: '44px',
              height: '6px',
              background: isLight ? '#e2e8f0' : '#1e293b',
              borderRadius: '9999px',
              overflow: 'hidden'
            }}>
              <div style={{
                width: `${progressPercent}%`,
                height: '100%',
                background: '#10b981',
                borderRadius: '9999px'
              }} />
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#059669' }}>
              {progressPercent}% Complete
            </span>
          </div>

          {/* Members Avatars */}
          <div style={{ display: 'flex', alignItems: 'center', marginRight: '4px' }}>
            {members.slice(0, 4).map((m, idx) => (
              <div
                key={m.id}
                title={`${m.name} (${m.email}) - ${m.role}`}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: m.avatar_color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  border: `2px solid ${isLight ? '#ffffff' : '#0b101c'}`,
                  marginLeft: idx === 0 ? 0 : '-8px',
                  zIndex: 10 - idx
                }}
              >
                {m.name.charAt(0).toUpperCase()}
              </div>
            ))}
            {members.length > 4 && (
              <div style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                background: isLight ? '#f1f5f9' : '#1e293b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: '0.72rem',
                border: `2px solid ${isLight ? '#ffffff' : '#0b101c'}`,
                marginLeft: '-8px'
              }}>
                +{members.length - 4}
              </div>
            )}
          </div>

          <button
            onClick={() => setInviteModalOpen(true)}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              background: isLight ? '#f8fafc' : '#1e293b',
              border: `1px solid ${isLight ? '#e2e8f0' : '#334155'}`,
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Users size={14} />
            Add Member
          </button>
        </div>
      </div>

      {/* Filter & View Switcher Toolbar */}
      <div style={{
        padding: '10px 28px',
        borderBottom: '1px solid var(--border-subtle)',
        background: isLight ? '#f8fafc' : '#0e1422',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        {/* Left: View mode toggler & Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            display: 'flex',
            background: isLight ? '#f1f5f9' : '#131b2e',
            padding: '3px',
            borderRadius: '8px',
            border: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`
          }}>
            <button
              onClick={() => setViewMode('kanban')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: '6px',
                fontSize: '0.82rem',
                fontWeight: 600,
                background: viewMode === 'kanban' ? (isLight ? '#ffffff' : '#1e293b') : 'transparent',
                color: viewMode === 'kanban' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: viewMode === 'kanban' && isLight ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              <Kanban size={14} />
              Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: '6px',
                fontSize: '0.82rem',
                fontWeight: 600,
                background: viewMode === 'list' ? (isLight ? '#ffffff' : '#1e293b') : 'transparent',
                color: viewMode === 'list' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: viewMode === 'list' && isLight ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              <List size={14} />
              List
            </button>
          </div>

          {/* Search box */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: isLight ? '#ffffff' : '#131b2e',
            border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
            borderRadius: '8px',
            padding: '5px 12px',
            width: '230px'
          }}>
            <Search size={14} color="var(--text-dim)" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: 'var(--text-primary)',
                fontSize: '0.82rem',
                width: '100%'
              }}
            />
          </div>
        </div>

        {/* Right: Dropdown filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600 }}>
            <Filter size={14} />
            <span>Filters:</span>
          </div>

          <select
            value={filterAssignee}
            onChange={e => setFilterAssignee(e.target.value)}
            style={{
              background: isLight ? '#ffffff' : '#131b2e',
              border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
              borderRadius: '6px',
              padding: '6px 12px',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 500,
              outline: 'none'
            }}
          >
            <option value="all">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map(m => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={e => setFilterPriority(e.target.value)}
            style={{
              background: isLight ? '#ffffff' : '#131b2e',
              border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
              borderRadius: '6px',
              padding: '6px 12px',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 500,
              outline: 'none'
            }}
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Main View: Kanban or List */}
      {viewMode === 'kanban' ? (
        <div style={{
          flex: 1,
          padding: '24px 28px',
          overflowX: 'auto',
          display: 'flex',
          gap: '20px',
          alignItems: 'flex-start'
        }}>
          {filteredColumns.map(col => (
            <KanbanColumn
              key={col.id}
              column={col}
              onAddTask={handleAddTask}
              onSelectTask={id => setSelectedTaskId(id)}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDropOnTask}
              onDropOnColumn={handleDropOnColumn}
            />
          ))}
        </div>
      ) : (
        <ProjectListView
          columns={filteredColumns}
          onSelectTask={id => setSelectedTaskId(id)}
        />
      )}

      {/* Task Detail Modal */}
      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          projectMembers={members}
          onClose={() => setSelectedTaskId(null)}
          onTaskDeleted={(taskId) => {
            setColumns(prev => prev.map(c => ({
              ...c,
              tasks: c.tasks.filter(t => t.id !== taskId)
            })));
          }}
          onTaskUpdated={(updated) => {
            setColumns(prev => prev.map(col => {
              if (col.id === updated.column_id) {
                return {
                  ...col,
                  tasks: col.tasks.map(t => t.id === updated.id ? updated : t)
                };
              }
              return col;
            }));
          }}
        />
      )}

      {/* Invite Member Modal */}
      {inviteModalOpen && (
        <InviteMemberModal
          projectId={projectId}
          existingMembers={members}
          onClose={() => setInviteModalOpen(false)}
          onMemberAdded={(newMem) => {
            setMembers(prev => [...prev, newMem]);
          }}
        />
      )}
    </div>
  );
}
