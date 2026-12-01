import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import ProjectBoard from './components/ProjectBoard';
import AuthModal from './components/AuthModal';
import CreateProjectModal from './components/CreateProjectModal';
import NotificationDrawer from './components/NotificationDrawer';
import { 
  CheckSquare, Plus, Bell, LogOut, Folder, Users, 
  ChevronRight, Layers, Sparkles, LayoutDashboard, Globe,
  Sun, Moon
} from 'lucide-react';

export default function App() {
  const { user, logout, loading, socket } = useAuth();
  const { theme, toggleTheme, isDark } = useTheme();
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);

  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/projects');
      setProjects(res.data);
      if (res.data.length > 0 && !activeProjectId) {
        setActiveProjectId(res.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load projects', err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProjects();
    }
  }, [user]);

  useEffect(() => {
    if (!socket) return;

    socket.on('online_users', (users) => {
      setOnlineCount(users.length);
    });

    socket.on('project_created', (data) => {
      fetchProjects();
    });

    return () => {
      socket.off('online_users');
      socket.off('project_created');
    };
  }, [socket]);

  const isLight = theme === 'light';

  if (loading) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-app)',
        color: 'var(--text-secondary)'
      }}>
        Initializing TaskFlow...
      </div>
    );
  }

  if (!user) {
    return <AuthModal />;
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-app)', overflow: 'hidden' }}>
      {/* Left Navigation Sidebar */}
      <aside style={{
        width: '260px',
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none'
      }}>
        {/* Brand App Header */}
        <div style={{
          padding: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          borderBottom: '1px solid var(--border-divider)'
        }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #6366f1, #3b82f6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)'
          }}>
            <CheckSquare color="#fff" size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              TaskFlow
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981' }} />
              <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600 }}>
                {onlineCount} {onlineCount === 1 ? 'user' : 'users'} online
              </span>
            </div>
          </div>
        </div>

        {/* Project Lists Section */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 8px 10px 8px',
            color: 'var(--text-dim)',
            fontSize: '0.74rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            <span>Projects</span>
            <button
              onClick={() => setCreateProjectOpen(true)}
              style={{
                color: '#3b82f6',
                background: isLight ? '#eff6ff' : '#1a2234',
                borderRadius: '6px',
                padding: '3px 7px',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '0.72rem',
                fontWeight: 600,
                border: `1px solid ${isLight ? '#bfdbfe' : '#28354f'}`
              }}
              title="Create new project"
            >
              <Plus size={13} />
              New
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {projects.map(p => {
              const isActive = p.id === activeProjectId;
              return (
                <button
                  key={p.id}
                  onClick={() => setActiveProjectId(p.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: isActive ? (isLight ? '#e0e7ff' : '#1e293b') : 'transparent',
                    color: isActive ? (isLight ? '#4338ca' : '#f8fafc') : 'var(--text-secondary)',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.86rem',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <Folder size={16} color={isActive ? '#4f46e5' : (isLight ? '#94a3b8' : '#64748b')} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </span>
                  </div>
                  {p.task_count > 0 && (
                    <span style={{
                      fontSize: '0.72rem',
                      background: isActive ? (isLight ? '#c7d2fe' : '#334155') : (isLight ? '#f1f5f9' : '#161f30'),
                      padding: '2px 7px',
                      borderRadius: '9999px',
                      color: isActive ? (isLight ? '#3730a3' : '#f1f5f9') : 'var(--text-dim)',
                      fontWeight: 600
                    }}>
                      {p.task_count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* User Profile Bar & Theme Toggle at bottom */}
        <div style={{
          padding: '16px',
          borderTop: '1px solid var(--border-divider)',
          background: 'var(--bg-sidebar)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.name}
                referrerPolicy="no-referrer"
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  flexShrink: 0
                }}
              />
            ) : (
              <div style={{
                width: '34px',
                height: '34px',
                borderRadius: '50%',
                background: user.avatar_color || '#4f46e5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.8rem',
                flexShrink: 0
              }}>
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.name}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.email}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              onClick={toggleTheme}
              title={`Switch to ${isLight ? 'Dark' : 'Light'} theme`}
              style={{
                padding: '6px',
                borderRadius: '6px',
                color: 'var(--text-secondary)',
                background: isLight ? '#f1f5f9' : '#1a2234'
              }}
            >
              {isLight ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            <button
              onClick={logout}
              title="Log out"
              style={{
                padding: '6px',
                borderRadius: '6px',
                color: 'var(--text-secondary)',
                background: isLight ? '#f1f5f9' : '#1a2234'
              }}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        {/* Top Navbar */}
        <header style={{
          height: '56px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-header)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 28px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {projects.find(p => p.id === activeProjectId)?.name || 'Kanban Board'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Real-time Indicator Badge */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '9999px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              fontSize: '0.75rem',
              color: '#059669',
              fontWeight: 600
            }}>
              <Globe size={13} />
              <span>WebSockets Live</span>
            </div>

            {/* Notification Bell */}
            <button
              onClick={() => setNotificationOpen(o => !o)}
              style={{
                position: 'relative',
                padding: '8px',
                borderRadius: '8px',
                background: notificationOpen ? (isLight ? '#e2e8f0' : '#1e293b') : (isLight ? '#f1f5f9' : '#131b2e'),
                color: 'var(--text-primary)',
                border: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`
              }}
            >
              <Bell size={17} />
            </button>
          </div>
        </header>

        {/* Board Content */}
        {activeProjectId ? (
          <ProjectBoard
            key={activeProjectId}
            projectId={activeProjectId}
            onProjectDeleted={() => {
              fetchProjects();
              setActiveProjectId(null);
            }}
          />
        ) : (
          <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-dim)'
          }}>
            <Folder size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
            <h3 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: '8px' }}>No Project Selected</h3>
            <p style={{ fontSize: '0.85rem', marginBottom: '16px' }}>Select an existing project from the sidebar or create a new one.</p>
            <button
              onClick={() => setCreateProjectOpen(true)}
              style={{
                padding: '10px 18px',
                borderRadius: '8px',
                background: '#4f46e5',
                color: '#fff',
                fontSize: '0.88rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Plus size={16} />
              Create Project
            </button>
          </div>
        )}
      </main>

      {/* Floating Notification Drawer */}
      <NotificationDrawer
        isOpen={notificationOpen}
        onClose={() => setNotificationOpen(false)}
      />

      {/* Create Project Modal */}
      {createProjectOpen && (
        <CreateProjectModal
          onClose={() => setCreateProjectOpen(false)}
          onProjectCreated={(newProject) => {
            fetchProjects();
            setActiveProjectId(newProject.id);
          }}
        />
      )}
    </div>
  );
}
