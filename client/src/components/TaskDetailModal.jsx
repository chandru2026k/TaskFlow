import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { 
  X, Calendar, Clock, User, MessageSquare, Send, Trash2, 
  AlertCircle, Tag, CheckSquare, Plus, CheckCircle2, ChevronDown 
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

const PRESET_LABEL_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f97316'
];

export default function TaskDetailModal({ taskId, onClose, projectMembers = [], onTaskUpdated, onTaskDeleted }) {
  const { user, socket } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [labels, setLabels] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [isTypingRemote, setIsTypingRemote] = useState(null);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#3b82f6');
  const [showAddLabel, setShowAddLabel] = useState(false);
  const commentsEndRef = useRef(null);

  const fetchTaskDetails = async () => {
    try {
      const res = await axios.get(`/api/tasks/${taskId}`);
      setTask(res.data);
      setComments(res.data.comments || []);
      setChecklists(res.data.checklists || []);
      setLabels(res.data.labels || []);
      setTitleInput(res.data.title);
      setDescriptionInput(res.data.description || '');
    } catch (err) {
      console.error('Error fetching task', err);
    }
  };

  useEffect(() => {
    if (taskId) {
      fetchTaskDetails();
    }
  }, [taskId]);

  useEffect(() => {
    if (!socket || !task) return;

    const handleCommentAdded = (data) => {
      if (data.taskId === task.id) {
        setComments(prev => [...prev, data.comment]);
        setTimeout(() => commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      }
    };

    const handleCommentDeleted = (data) => {
      if (data.taskId === task.id) {
        setComments(prev => prev.filter(c => c.id !== data.commentId));
      }
    };

    const handleTaskUpdated = (updated) => {
      if (updated.id === task.id) {
        setTask(prev => ({ ...prev, ...updated }));
        setChecklists(updated.checklists || []);
        setLabels(updated.labels || []);
        setTitleInput(updated.title);
        setDescriptionInput(updated.description || '');
      }
    };

    const handleRemoteTyping = (data) => {
      if (data.taskId === task.id) {
        setIsTypingRemote(data.isTyping ? data.user.name : null);
      }
    };

    socket.on('comment_added', handleCommentAdded);
    socket.on('comment_deleted', handleCommentDeleted);
    socket.on('task_updated', handleTaskUpdated);
    socket.on('user_typing_comment', handleRemoteTyping);

    return () => {
      socket.off('comment_added', handleCommentAdded);
      socket.off('comment_deleted', handleCommentDeleted);
      socket.off('task_updated', handleTaskUpdated);
      socket.off('user_typing_comment', handleRemoteTyping);
    };
  }, [socket, task?.id]);

  const handleUpdate = async (field, value) => {
    try {
      const payload = { [field]: value };
      const res = await axios.patch(`/api/tasks/${taskId}`, payload);
      setTask(res.data);
      if (onTaskUpdated) onTaskUpdated(res.data);
    } catch (err) {
      console.error('Update failed', err);
    }
  };

  const handleAddChecklist = async (e) => {
    e.preventDefault();
    if (!newChecklistTitle.trim()) return;
    try {
      const res = await axios.post(`/api/tasks/${taskId}/checklists`, { title: newChecklistTitle.trim() });
      setChecklists(res.data.task.checklists || []);
      setNewChecklistTitle('');
      if (onTaskUpdated) onTaskUpdated(res.data.task);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleChecklist = async (itemId, currentCompleted) => {
    try {
      const res = await axios.patch(`/api/tasks/checklists/${itemId}`, { is_completed: !currentCompleted });
      setChecklists(res.data.task.checklists || []);
      if (onTaskUpdated) onTaskUpdated(res.data.task);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChecklist = async (itemId) => {
    try {
      const res = await axios.delete(`/api/tasks/checklists/${itemId}`);
      setChecklists(res.data.task.checklists || []);
      if (onTaskUpdated) onTaskUpdated(res.data.task);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddLabel = async (e) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    try {
      const res = await axios.post(`/api/tasks/${taskId}/labels`, {
        name: newLabelName.trim(),
        color: newLabelColor
      });
      setLabels(res.data.labels || []);
      setNewLabelName('');
      setShowAddLabel(false);
      if (onTaskUpdated) onTaskUpdated(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteLabel = async (labelId) => {
    try {
      const res = await axios.delete(`/api/tasks/labels/${labelId}`);
      setLabels(res.data.labels || []);
      if (onTaskUpdated) onTaskUpdated(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || submittingComment) return;

    setSubmittingComment(true);
    try {
      await axios.post(`/api/comments/${taskId}`, { content: newComment });
      setNewComment('');
      if (socket && task) {
        socket.emit('typing_comment', { projectId: task.project_id, taskId: task.id, isTyping: false });
      }
      setTimeout(() => commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      console.error('Comment error', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleTypingChange = (e) => {
    setNewComment(e.target.value);
    if (socket && task) {
      socket.emit('typing_comment', {
        projectId: task.project_id,
        taskId: task.id,
        isTyping: e.target.value.length > 0
      });
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await axios.delete(`/api/tasks/${taskId}`);
      if (onTaskDeleted) onTaskDeleted(taskId);
      onClose();
    } catch (err) {
      console.error('Delete failed', err);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await axios.delete(`/api/comments/item/${commentId}`);
    } catch (err) {
      console.error(err);
    }
  };

  if (!task) return null;

  const completedChecklistCount = checklists.filter(c => c.is_completed).length;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ height: '88vh', maxWidth: '860px', background: 'var(--bg-modal)' }}
      >
        {/* Header Bar */}
        <div style={{
          padding: '18px 24px',
          borderBottom: '1px solid var(--border-divider)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: isLight ? '#f8fafc' : '#131b2e'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className={`badge badge-${task.priority}`}>
              {task.priority} priority
            </span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
              Created by {task.creator_name}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleDeleteTask}
              title="Delete task"
              style={{
                padding: '8px',
                borderRadius: '8px',
                color: '#ef4444',
                background: isLight ? '#fee2e2' : '#1e293b'
              }}
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={onClose}
              style={{
                padding: '8px',
                borderRadius: '8px',
                color: 'var(--text-secondary)',
                background: isLight ? '#f1f5f9' : '#1e293b'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Main Area */}
          <div style={{ flex: 1, padding: '24px', overflowY: 'auto', borderRight: '1px solid var(--border-divider)' }}>
            {/* Title */}
            {editingTitle ? (
              <input
                autoFocus
                value={titleInput}
                onChange={e => setTitleInput(e.target.value)}
                onBlur={() => {
                  setEditingTitle(false);
                  if (titleInput.trim() && titleInput !== task.title) {
                    handleUpdate('title', titleInput.trim());
                  }
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    setEditingTitle(false);
                    if (titleInput.trim() && titleInput !== task.title) {
                      handleUpdate('title', titleInput.trim());
                    }
                  }
                }}
                style={{
                  width: '100%',
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  background: 'var(--bg-input)',
                  border: '1px solid #3b82f6',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  marginBottom: '16px'
                }}
              />
            ) : (
              <h2
                onClick={() => setEditingTitle(true)}
                title="Click to rename"
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '16px',
                  cursor: 'pointer',
                  lineHeight: 1.4
                }}
              >
                {task.title}
              </h2>
            )}

            {/* Labels container */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginBottom: '20px' }}>
              {labels.map(l => (
                <span
                  key={l.id}
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: `${l.color}${isLight ? '18' : '25'}`,
                    color: l.color,
                    border: `1px solid ${l.color}${isLight ? '35' : '40'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Tag size={12} />
                  {l.name}
                  <button
                    onClick={() => handleDeleteLabel(l.id)}
                    style={{ color: l.color, opacity: 0.8, padding: '1px' }}
                    title="Remove label"
                  >
                    ×
                  </button>
                </span>
              ))}

              {showAddLabel ? (
                <form onSubmit={handleAddLabel} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    autoFocus
                    type="text"
                    placeholder="Label name"
                    value={newLabelName}
                    onChange={e => setNewLabelName(e.target.value)}
                    style={{
                      background: 'var(--bg-input)',
                      border: '1px solid #3b82f6',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '0.75rem',
                      color: 'var(--text-primary)',
                      outline: 'none',
                      width: '110px'
                    }}
                  />
                  <div style={{ display: 'inline-flex', gap: '3px' }}>
                    {PRESET_LABEL_COLORS.map(c => (
                      <div
                        key={c}
                        onClick={() => setNewLabelColor(c)}
                        style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '50%',
                          background: c,
                          cursor: 'pointer',
                          outline: newLabelColor === c ? '2px solid #3b82f6' : 'none'
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    style={{
                      padding: '3px 8px',
                      background: '#4f46e5',
                      color: '#fff',
                      borderRadius: '4px',
                      fontSize: '0.72rem',
                      fontWeight: 600
                    }}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddLabel(false)}
                    style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setShowAddLabel(true)}
                  style={{
                    fontSize: '0.75rem',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: isLight ? '#f1f5f9' : '#1a2234',
                    color: 'var(--text-secondary)',
                    border: `1px dashed ${isLight ? '#cbd5e1' : '#334155'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontWeight: 600
                  }}
                >
                  <Plus size={12} /> Add Tag
                </button>
              )}
            </div>

            {/* Description */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Description
              </label>
              <textarea
                rows={3}
                value={descriptionInput}
                onChange={e => setDescriptionInput(e.target.value)}
                onBlur={() => {
                  if (descriptionInput !== task.description) {
                    handleUpdate('description', descriptionInput);
                  }
                }}
                placeholder="Add more details, requirements, or links..."
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                  borderRadius: '8px',
                  padding: '12px',
                  fontSize: '0.88rem',
                  lineHeight: 1.5,
                  color: 'var(--text-primary)',
                  resize: 'vertical',
                  outline: 'none'
                }}
              />
            </div>

            {/* Subtasks / Checklist */}
            <div style={{ marginBottom: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckSquare size={16} color="#3b82f6" />
                  <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Subtasks Checklist
                  </h3>
                </div>
                {checklists.length > 0 && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {completedChecklistCount}/{checklists.length} completed
                  </span>
                )}
              </div>

              {/* Progress bar */}
              {checklists.length > 0 && (
                <div style={{ width: '100%', height: '5px', background: isLight ? '#e2e8f0' : '#1e293b', borderRadius: '999px', overflow: 'hidden', marginBottom: '12px' }}>
                  <div style={{
                    width: `${(completedChecklistCount / checklists.length) * 100}%`,
                    height: '100%',
                    background: completedChecklistCount === checklists.length ? '#10b981' : '#3b82f6',
                    borderRadius: '999px',
                    transition: 'width 0.2s ease'
                  }} />
                </div>
              )}

              {/* List of checklist items */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                {checklists.map(item => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: item.is_completed ? (isLight ? '#f0fdf4' : 'rgba(16, 185, 129, 0.08)') : 'var(--bg-input)',
                      border: `1px solid ${isLight ? (item.is_completed ? '#bbf7d0' : '#e2e8f0') : '#1e293b'}`
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', flex: 1 }}>
                      <input
                        type="checkbox"
                        checked={!!item.is_completed}
                        onChange={() => handleToggleChecklist(item.id, !!item.is_completed)}
                        style={{ cursor: 'pointer', accentColor: '#10b981' }}
                      />
                      <span style={{
                        fontSize: '0.85rem',
                        color: item.is_completed ? 'var(--text-dim)' : 'var(--text-primary)',
                        textDecoration: item.is_completed ? 'line-through' : 'none'
                      }}>
                        {item.title}
                      </span>
                    </label>
                    <button
                      onClick={() => handleDeleteChecklist(item.id)}
                      style={{ color: '#ef4444', opacity: 0.7, padding: '2px' }}
                      title="Delete subtask"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add checklist input */}
              <form onSubmit={handleAddChecklist} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={newChecklistTitle}
                  onChange={e => setNewChecklistTitle(e.target.value)}
                  placeholder="Add a new subtask..."
                  style={{
                    flex: 1,
                    background: 'var(--bg-input)',
                    border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                    borderRadius: '6px',
                    padding: '8px 12px',
                    fontSize: '0.84rem',
                    color: 'var(--text-primary)',
                    outline: 'none'
                  }}
                />
                <button
                  type="submit"
                  disabled={!newChecklistTitle.trim()}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    background: isLight ? '#f1f5f9' : '#1e293b',
                    color: 'var(--text-primary)',
                    border: `1px solid ${isLight ? '#cbd5e1' : 'transparent'}`,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    opacity: !newChecklistTitle.trim() ? 0.5 : 1
                  }}
                >
                  Add Item
                </button>
              </form>
            </div>

            {/* Comments Thread */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquare size={17} color="#6366f1" />
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Activity & Discussion
                  </h3>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                  {comments.length} comments
                </span>
              </div>

              {/* Comments List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
                {comments.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', fontStyle: 'italic', padding: '12px 0' }}>
                    No comments yet. Start the conversation below!
                  </p>
                ) : (
                  comments.map(c => {
                    const isSelf = c.user_id === user.id;
                    return (
                      <div key={c.id} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          background: c.user_color || '#4f46e5',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '0.75rem',
                          flexShrink: 0
                        }}>
                          {c.user_name ? c.user_name.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div style={{
                          flex: 1,
                          background: isLight ? '#f8fafc' : '#1a2234',
                          border: `1px solid ${isLight ? '#e2e8f0' : '#28354f'}`,
                          borderRadius: '10px',
                          padding: '10px 14px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {c.user_name}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                                {c.created_at ? formatDistanceToNow(new Date(c.created_at), { addSuffix: true }) : ''}
                              </span>
                              {isSelf && (
                                <button
                                  onClick={() => handleDeleteComment(c.id)}
                                  title="Delete comment"
                                  style={{ color: '#ef4444', padding: '2px', opacity: 0.7 }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                            {c.content}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={commentsEndRef} />
              </div>

              {/* Typing indicator */}
              {isTypingRemote && (
                <div style={{ fontSize: '0.78rem', color: '#2563eb', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span className="typing-dots">💬 {isTypingRemote} is typing...</span>
                </div>
              )}

              {/* Add comment box */}
              <form onSubmit={handleCommentSubmit} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={newComment}
                  onChange={handleTypingChange}
                  placeholder="Write a comment or update..."
                  style={{
                    flex: 1,
                    background: 'var(--bg-input)',
                    border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                    borderRadius: '8px',
                    padding: '10px 14px',
                    fontSize: '0.88rem',
                    outline: 'none',
                    color: 'var(--text-primary)'
                  }}
                />
                <button
                  type="submit"
                  disabled={!newComment.trim() || submittingComment}
                  style={{
                    padding: '10px 16px',
                    background: '#4f46e5',
                    color: '#fff',
                    borderRadius: '8px',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    opacity: (!newComment.trim() || submittingComment) ? 0.5 : 1
                  }}
                >
                  <Send size={15} />
                  Post
                </button>
              </form>
            </div>
          </div>

          {/* Right Meta Sidebar */}
          <div style={{
            width: '260px',
            background: isLight ? '#f8fafc' : '#0e1422',
            padding: '24px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '22px'
          }}>
            {/* Assignee Selection */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-dim)', letterSpacing: '0.05em', marginBottom: '8px' }}>
                Assignee
              </label>
              <select
                value={task.assignee_id || ''}
                onChange={e => handleUpdate('assignee_id', e.target.value ? parseInt(e.target.value, 10) : null)}
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                  borderRadius: '8px',
                  padding: '9px 12px',
                  fontSize: '0.85rem',
                  outline: 'none',
                  color: 'var(--text-primary)'
                }}
              >
                <option value="">Unassigned</option>
                {projectMembers.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            {/* Priority Selection */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-dim)', letterSpacing: '0.05em', marginBottom: '8px' }}>
                Priority Level
              </label>
              <select
                value={task.priority}
                onChange={e => handleUpdate('priority', e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                  borderRadius: '8px',
                  padding: '9px 12px',
                  fontSize: '0.85rem',
                  outline: 'none',
                  color: 'var(--text-primary)'
                }}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Due Date */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-dim)', letterSpacing: '0.05em', marginBottom: '8px' }}>
                Due Date
              </label>
              <input
                type="date"
                value={task.due_date || ''}
                onChange={e => handleUpdate('due_date', e.target.value || null)}
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                  borderRadius: '8px',
                  padding: '9px 12px',
                  fontSize: '0.85rem',
                  outline: 'none',
                  color: 'var(--text-primary)'
                }}
              />
            </div>

            <div style={{ marginTop: 'auto', borderTop: '1px solid var(--border-divider)', paddingTop: '16px' }}>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', lineHeight: 1.4 }}>
                Last updated: {task.updated_at ? format(new Date(task.updated_at), 'MMM d, h:mm a') : 'Recently'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
