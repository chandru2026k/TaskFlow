import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('taskflow_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('taskflow_token') || null);
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [googleClientId, setGoogleClientId] = useState(
    () => import.meta.env.VITE_GOOGLE_CLIENT_ID || null
  );

  // Fetch server auth configuration (e.g., GOOGLE_CLIENT_ID)
  useEffect(() => {
    let active = true;
    axios.get('/api/auth/config')
      .then((res) => {
        if (active && res.data?.googleClientId) {
          setGoogleClientId(res.data.googleClientId);
        }
      })
      .catch(() => {
        // Ignore if config endpoint is unavailable; falls back to VITE_GOOGLE_CLIENT_ID
      });
    return () => { active = false; };
  }, []);

  // Configure axios authorization header
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('taskflow_token', token);
    } else {
      delete axios.defaults.headers.common['Authorization'];
      localStorage.removeItem('taskflow_token');
    }
  }, [token]);

  // Connect socket when user & token are present
  useEffect(() => {
    if (!token || !user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setLoading(false);
      return;
    }

    const newSocket = io({
      auth: { token },
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('⚡ Socket connected to server');
    });

    newSocket.on('connect_error', (err) => {
      console.warn('Socket connection error:', err.message);
    });

    setSocket(newSocket);
    setLoading(false);

    return () => {
      newSocket.disconnect();
    };
  }, [token, user?.id]);

  const persistSession = (data) => {
    setUser(data.user);
    setToken(data.token);
    localStorage.setItem('taskflow_user', JSON.stringify(data.user));
    return data;
  };

  const login = async (email, password) => {
    const res = await axios.post('/api/auth/login', { email, password });
    return persistSession(res.data);
  };

  const register = async (name, email, password) => {
    const res = await axios.post('/api/auth/register', { name, email, password });
    return persistSession(res.data);
  };

  const loginWithGoogle = async ({ credential, accessToken }) => {
    const res = await axios.post('/api/auth/google', { credential, accessToken });
    return persistSession(res.data);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('taskflow_user');
    localStorage.removeItem('taskflow_token');
    if (socket) socket.disconnect();
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      socket,
      googleClientId,
      login,
      register,
      loginWithGoogle,
      logout,
      loading
    }}>
      {children}
    </AuthContext.Provider>
  );
};
