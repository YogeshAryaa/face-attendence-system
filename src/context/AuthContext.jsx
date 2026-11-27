import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fat_user')); } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('fat_token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('fat_token');
        localStorage.removeItem('fat_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // Multi-tab synchronization: keep auth and privacy state in sync across tabs
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'fat_token' || event.key === 'fat_user') {
        const token = localStorage.getItem('fat_token');
        if (!token) {
          setUser(null);
        } else {
          try {
            const nextUser = JSON.parse(localStorage.getItem('fat_user'));
            setUser(nextUser);
          } catch {
            setUser(null);
          }
        }
      }
    };

    window.addEventListener('storage', handleStorage);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('fat_auth');
        channel.onmessage = (event) => {
          if (event.data?.type === 'LOGOUT') {
            setUser(null);
          } else if (event.data?.type === 'LOGIN') {
            setUser(event.data.user);
          }
        };
      } catch {}
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        try { channel.close(); } catch {}
      }
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('fat_token', res.data.token);
    localStorage.setItem('fat_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('fat_auth');
        channel.postMessage({ type: 'LOGIN', user: res.data.user });
        channel.close();
      } catch {}
    }
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('fat_token');
    localStorage.removeItem('fat_user');
    setUser(null);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('fat_auth');
        channel.postMessage({ type: 'LOGOUT' });
        channel.close();
      } catch {}
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
