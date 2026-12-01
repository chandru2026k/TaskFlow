import React, { useState } from 'react';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CheckSquare, ArrowRight, Sun, Moon } from 'lucide-react';

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function GoogleButtonConfigured({ isLight, disabled, onSuccess, onError, onLoadingChange }) {
  const triggerGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      onLoadingChange(true);
      try {
        await onSuccess(tokenResponse.access_token);
      } catch (err) {
        onError(err.response?.data?.error || 'Google sign-in failed.');
      } finally {
        onLoadingChange(false);
      }
    },
    onError: () => {
      onError('Google sign-in was cancelled or failed.');
    }
  });

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => triggerGoogleLogin()}
      style={{
        width: '100%',
        padding: '11px 14px',
        borderRadius: '9px',
        background: isLight ? '#ffffff' : '#1a2234',
        border: `1px solid ${isLight ? '#cbd5e1' : '#334155'}`,
        color: isLight ? '#0f172a' : '#f8fafc',
        fontSize: '0.9rem',
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        boxShadow: isLight ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
        opacity: disabled ? 0.65 : 1
      }}
    >
      <GoogleLogo />
      Continue with Google
    </button>
  );
}

const DEMO_PROFILES = [
  {
    email: 'alex@taskflow.dev',
    label: '👑 Alex (Team Lead)',
    lightBg: '#eff6ff',
    lightBorder: '#bfdbfe',
    lightColor: '#1d4ed8',
    darkColor: '#93c5fd'
  },
  {
    email: 'sarah@taskflow.dev',
    label: '🎨 Sarah (Design)',
    lightBg: '#ecfdf5',
    lightBorder: '#a7f3d0',
    lightColor: '#047857',
    darkColor: '#6ee7b7'
  },
  {
    email: 'marcus@taskflow.dev',
    label: '💻 Marcus (Fullstack)',
    lightBg: '#fffbeb',
    lightBorder: '#fde68a',
    lightColor: '#b45309',
    darkColor: '#fcd34d'
  },
  {
    email: 'elena@taskflow.dev',
    label: '🛡️ Elena (Security)',
    lightBg: '#fdf2f8',
    lightBorder: '#fbcfe8',
    lightColor: '#be185d',
    darkColor: '#f472b6'
  }
];

export default function AuthModal({ initialMode = 'login', onClose }) {
  const { login, register, loginWithGoogle, googleClientId } = useAuth();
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

  const handleGoogleAccessToken = async (accessToken) => {
    setError('');
    await loginWithGoogle({ accessToken });
    if (onClose) onClose();
  };

  const handleDemoSignIn = async (userEmail) => {
    setError('');
    setEmail(userEmail);
    setPassword('password123');
    setLoading(true);
    try {
      await login(userEmail, 'password123');
      if (onClose) onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestMockSignIn = async () => {
    setError('');
    setLoading(true);
    const guestEmail = 'guest@taskflow.dev';
    const guestPassword = 'password123';
    try {
      await login(guestEmail, guestPassword);
      if (onClose) onClose();
    } catch {
      try {
        await register('Guest Collaborator', guestEmail, guestPassword);
        if (onClose) onClose();
      } catch (err) {
        setError(err.response?.data?.error || 'Mock guest sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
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
          marginBottom: '20px',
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
            fontSize: '0.83rem',
            lineHeight: 1.45,
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        {/* Google Sign-In */}
        <div style={{ marginBottom: '18px' }}>
          {googleClientId ? (
            <GoogleOAuthProvider clientId={googleClientId}>
              <GoogleButtonConfigured
                isLight={isLight}
                disabled={loading}
                onSuccess={handleGoogleAccessToken}
                onError={(msg) => setError(msg)}
                onLoadingChange={setLoading}
              />
            </GoogleOAuthProvider>
          ) : (
            <button
              type="button"
              onClick={() => setError(
                'Google OAuth is ready! To enable live Google Sign-In, add GOOGLE_CLIENT_ID to server/.env (and add http://localhost:3000 + http://localhost:3001 to Authorized JavaScript origins in Google Cloud Console), then restart the backend.'
              )}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: '9px',
                background: isLight ? '#ffffff' : '#1a2234',
                border: `1px solid ${isLight ? '#cbd5e1' : '#334155'}`,
                color: isLight ? '#0f172a' : '#f8fafc',
                fontSize: '0.9rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                boxShadow: isLight ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
              }}
            >
              <GoogleLogo />
              Continue with Google
            </button>
          )}
        </div>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px' }}>
          <div style={{ flex: 1, height: '1px', background: isLight ? '#e2e8f0' : '#1e293b' }} />
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            or with email
          </span>
          <div style={{ flex: 1, height: '1px', background: isLight ? '#e2e8f0' : '#1e293b' }} />
        </div>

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
              marginTop: '6px',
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

        {/* Instant Mock / Demo Sign-In */}
        <div style={{ marginTop: '24px', borderTop: `1px solid ${isLight ? '#e2e8f0' : '#1e293b'}`, paddingTop: '18px' }}>
          <p style={{ fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px', fontWeight: 700 }}>
            ⚡ Instant Mock Sign-In (One-Click)
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
            {DEMO_PROFILES.map((profile) => (
              <button
                key={profile.email}
                type="button"
                disabled={loading}
                onClick={() => handleDemoSignIn(profile.email)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  background: isLight ? profile.lightBg : '#1a2234',
                  border: `1px solid ${isLight ? profile.lightBorder : '#28354f'}`,
                  color: isLight ? profile.lightColor : profile.darkColor,
                  fontSize: '0.78rem',
                  textAlign: 'left',
                  fontWeight: 600,
                  opacity: loading ? 0.65 : 1
                }}
              >
                {profile.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleGuestMockSignIn}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '8px',
              background: isLight ? '#f8fafc' : '#161f30',
              border: `1px dashed ${isLight ? '#cbd5e1' : '#334155'}`,
              color: isLight ? '#334155' : '#cbd5e1',
              fontSize: '0.82rem',
              fontWeight: 600,
              opacity: loading ? 0.65 : 1
            }}
          >
            👤 Quick Mock Sign-In as Guest Collaborator
          </button>
        </div>
      </div>
    </div>
  );
}
