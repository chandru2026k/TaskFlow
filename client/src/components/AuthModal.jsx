import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CheckSquare, ArrowRight, Sun, Moon } from 'lucide-react';

export default function AuthModal({ initialMode = 'login', onClose }) {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isLogin, setIsLogin] = useState(initialMode === 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      if (onClose) onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoUser = (userEmail) => {
    setEmail(userEmail);
    setPassword('password123');
  };

  const isLight = theme === 'light';

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: isLight 
        ? 'radial-gradient(ellipse at top, #e0e7ff 0%, #f8fafc 70%)'
        : 'radial-gradient(ellipse at top, #1e1b4b 0%, #0b0f19 70%)',
      padding: '24px',
      position: 'relative'
    }}>
      {/* Top right theme toggle */}
      <button
        onClick={toggleTheme}
        style={{
          position: 'absolute',
          top: '20px',
          right: '24px',
          padding: '8px 12px',
          borderRadius: '999px',
          background: isLight ? '#ffffff' : '#1e293b',
          border: `1px solid ${isLight ? '#e2e8f0' : '#334155'}`,
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          color: isLight ? '#475569' : '#e2e8f0',
          fontSize: '0.8rem',
          fontWeight: 600,
          boxShadow: isLight ? '0 2px 6px rgba(0,0,0,0.06)' : 'none'
        }}
      >
        {isLight ? <Moon size={15} /> : <Sun size={15} />}
        {isLight ? 'Dark' : 'Light'} Mode
      </button>

      <div style={{
        maxWidth: '460px',
        width: '100%',
        background: isLight ? '#ffffff' : '#111827',
        border: `1px solid ${isLight ? '#e2e8f0' : '#1f2937'}`,
        borderRadius: '20px',
        padding: '36px',
        boxShadow: isLight ? '0 20px 40px rgba(0,0,0,0.08)' : '0 25px 50px -12px rgba(0,0,0,0.7)'
      }}>
        {/* Brand header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #4f46e5, #3b82f6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 16px rgba(99, 102, 241, 0.3)'
          }}>
            <CheckSquare color="#fff" size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.02em', color: isLight ? '#0f172a' : '#f8fafc' }}>
              TaskFlow
            </h1>
            <p style={{ fontSize: '0.82rem', color: isLight ? '#64748b' : '#94a3b8' }}>
              Real-time Team Project Collaboration
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div style={{
          display: 'flex',
          background: isLight ? '#f1f5f9' : '#0b0f19',
          padding: '4px',
          borderRadius: '10px',
          marginBottom: '24px',
          border: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`
        }}>
          <button
            type="button"
            onClick={() => setIsLogin(true)}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '7px',
              fontSize: '0.9rem',
              fontWeight: 600,
              color: isLogin ? (isLight ? '#0f172a' : '#fff') : (isLight ? '#64748b' : '#94a3b8'),
              background: isLogin ? (isLight ? '#ffffff' : '#1e293b') : 'transparent',
              boxShadow: isLogin && isLight ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setIsLogin(false)}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '7px',
              fontSize: '0.9rem',
              fontWeight: 600,
              color: !isLogin ? (isLight ? '#0f172a' : '#fff') : (isLight ? '#64748b' : '#94a3b8'),
              background: !isLogin ? (isLight ? '#ffffff' : '#1e293b') : 'transparent',
              boxShadow: !isLogin && isLight ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            borderRadius: '8px',
            padding: '10px 14px',
            color: '#dc2626',
            fontSize: '0.85rem',
            marginBottom: '18px'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {!isLogin && (
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Rivera"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: isLight ? '#f8fafc' : '#0b0f19',
                  border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                  color: isLight ? '#0f172a' : '#f8fafc',
                  fontSize: '0.9rem',
                  outline: 'none'
                }}
              />
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
              Work Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@taskflow.dev"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                background: isLight ? '#f8fafc' : '#0b0f19',
                border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                color: isLight ? '#0f172a' : '#f8fafc',
                fontSize: '0.9rem',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#475569' : '#94a3b8', marginBottom: '6px' }}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                background: isLight ? '#f8fafc' : '#0b0f19',
                border: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}`,
                color: isLight ? '#0f172a' : '#f8fafc',
                fontSize: '0.9rem',
                outline: 'none'
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '8px',
              padding: '12px',
              borderRadius: '9px',
              background: 'linear-gradient(135deg, #4f46e5, #3b82f6)',
              color: '#fff',
              fontSize: '0.95rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Get Started Free'}
            <ArrowRight size={18} />
          </button>
        </form>

        {/* Quick Demo Switcher */}
        <div style={{ marginTop: '28px', borderTop: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`, paddingTop: '20px' }}>
          <p style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px', fontWeight: 700 }}>
            ⚡ One-Click Demo Profiles (password: password123)
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setDemoUser('alex@taskflow.dev')}
              style={{
                padding: '8px 10px',
                borderRadius: '6px',
                background: isLight ? '#eff6ff' : '#1a2234',
                border: `1px solid ${isLight ? '#bfdbfe' : '#28354f'}`,
                color: isLight ? '#1d4ed8' : '#93c5fd',
                fontSize: '0.78rem',
                textAlign: 'left',
                fontWeight: 600
              }}
            >
              👑 Alex (Team Lead)
            </button>
            <button
              type="button"
              onClick={() => setDemoUser('sarah@taskflow.dev')}
              style={{
                padding: '8px 10px',
                borderRadius: '6px',
                background: isLight ? '#ecfdf5' : '#1a2234',
                border: `1px solid ${isLight ? '#a7f3d0' : '#28354f'}`,
                color: isLight ? '#047857' : '#6ee7b7',
                fontSize: '0.78rem',
                textAlign: 'left',
                fontWeight: 600
              }}
            >
              🎨 Sarah (Design)
            </button>
            <button
              type="button"
              onClick={() => setDemoUser('marcus@taskflow.dev')}
              style={{
                padding: '8px 10px',
                borderRadius: '6px',
                background: isLight ? '#fffbeb' : '#1a2234',
                border: `1px solid ${isLight ? '#fde68a' : '#28354f'}`,
                color: isLight ? '#b45309' : '#fcd34d',
                fontSize: '0.78rem',
                textAlign: 'left',
                fontWeight: 600
              }}
            >
              💻 Marcus (Fullstack)
            </button>
            <button
              type="button"
              onClick={() => setDemoUser('elena@taskflow.dev')}
              style={{
                padding: '8px 10px',
                borderRadius: '6px',
                background: isLight ? '#fdf2f8' : '#1a2234',
                border: `1px solid ${isLight ? '#fbcfe8' : '#28354f'}`,
                color: isLight ? '#be185d' : '#f472b6',
                fontSize: '0.78rem',
                textAlign: 'left',
                fontWeight: 600
              }}
            >
              🛡️ Elena (Security)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
