import { useEffect, useState, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/axios.js';
import Brand from '../components/Brand.jsx';

const NAV = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/employees', label: 'Employees' },
  { to: '/admin/attendance', label: 'Attendance' },
  { to: '/admin/kiosk', label: 'Attendance Kiosk' },
  { to: '/admin/departments', label: 'Departments' },
  { to: '/admin/shifts', label: 'Shifts' },
  { to: '/admin/leaves', label: 'Leaves' },
  { to: '/admin/holidays', label: 'Holidays' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/settings', label: 'Settings' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showAlertsDropdown, setShowAlertsDropdown] = useState(false);
  const [toastAlert, setToastAlert] = useState(null);
  const dropdownRef = useRef(null);

  const doLogout = () => {
    logout();
    navigate('/login');
  };

  const fetchAlerts = async () => {
    try {
      const res = await api.get('/security/alerts');
      setAlerts(res.data.items || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {}
  };

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 15000); // 15-second polling

    // Cross-tab immediate notification via BroadcastChannel
    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('fat_security_alerts');
        channel.onmessage = (event) => {
          if (event.data?.type === 'NEW_SECURITY_ALERT') {
            fetchAlerts();
            setToastAlert({
              title: event.data.title || 'Security Alert: Spoofing Attempt',
              message: event.data.message || 'Cheating / spoofing attempt detected.',
              time: new Date(),
            });
          }
        };
      } catch {}
    }

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowAlertsDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      clearInterval(interval);
      if (channel) {
        try { channel.close(); } catch {}
      }
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Auto-dismiss toast after 6 seconds
  useEffect(() => {
    if (toastAlert) {
      const timer = setTimeout(() => setToastAlert(null), 6500);
      return () => clearTimeout(timer);
    }
  }, [toastAlert]);

  const markAllAsRead = async () => {
    try {
      await api.put('/security/alerts/read-all');
      setUnreadCount(0);
      setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
    } catch {}
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Toast Notification for Real-Time Spoofing Detection */}
      {toastAlert && (
        <div className="fixed top-5 right-5 z-50 max-w-sm w-full bg-red-950 text-white rounded-xl shadow-2xl border-2 border-red-500 p-4 animate-bounce">
          <div className="flex items-start justify-between gap-3">
            <div className="text-2xl">🚨</div>
            <div className="flex-1">
              <div className="font-bold text-red-200 text-sm flex items-center gap-1.5">
                <span>{toastAlert.title}</span>
              </div>
              <p className="text-xs text-red-100 mt-1">{toastAlert.message}</p>
              <div className="text-[10px] text-red-300 mt-1.5 opacity-80">
                {new Date(toastAlert.time).toLocaleTimeString()} • Attendance Kiosk
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToastAlert(null)}
              className="text-red-300 hover:text-white text-sm font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-full md:w-60 bg-gradient-to-b from-slate-950 to-brand-900 text-slate-300 flex flex-col shrink-0">
        <div className="px-5 py-5 flex items-center justify-between">
          <Brand size="sm" />
        </div>
        <nav className="flex px-3 pb-2 gap-1 overflow-x-auto md:flex-1 md:block md:pb-0 md:space-y-1 md:overflow-visible">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `block whitespace-nowrap px-3 py-2 rounded-lg text-sm transition ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-4 p-3 border-t border-slate-800 text-sm md:block md:p-4">
          <div className="text-white font-medium truncate">{user?.name}</div>
          <div className="hidden md:block text-slate-500 text-xs">Administrator</div>
          <button onClick={doLogout} className="btn-secondary text-xs md:mt-3 md:w-full">
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 flex-1 flex flex-col">
        {/* Top Header with Notification Bell */}
        <header className="bg-white border-b border-slate-200 px-4 py-2.5 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-xs">
          <div className="text-xs sm:text-sm font-medium text-slate-500">
            Attendance Administration Panel
          </div>

          <div className="flex items-center gap-3" ref={dropdownRef}>
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAlertsDropdown(!showAlertsDropdown)}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition flex items-center justify-center cursor-pointer"
                title="Security & Spoofing Notifications"
              >
                <span className="text-xl">🔔</span>
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow-xs animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover Dropdown */}
              {showAlertsDropdown && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-slate-200 py-3 z-50 text-slate-800">
                  <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                      <span>🚨</span>
                      <span>Security Alerts</span>
                      {unreadCount > 0 && (
                        <span className="bg-red-100 text-red-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-1">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="text-xs text-brand-600 hover:text-brand-800 font-medium"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {alerts.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        <div className="text-2xl mb-1">🛡️</div>
                        <div>No security or spoofing alerts.</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">System is running securely.</div>
                      </div>
                    ) : (
                      alerts.map((alert) => (
                        <div
                          key={alert._id}
                          className={`p-3 text-xs transition hover:bg-slate-50 ${
                            !alert.isRead ? 'bg-red-50/50' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900 flex items-center gap-1">
                              {!alert.isRead && (
                                <span className="w-1.5 h-1.5 rounded-full bg-red-600 inline-block" />
                              )}
                              {alert.title}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1">{alert.message}</p>
                          <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-400">
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-medium">
                              {alert.source || 'Kiosk'}
                            </span>
                            {alert.employeeName && (
                              <span>Target: {alert.employeeName}</span>
                            )}
                            <span>{new Date(alert.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="text-xs text-slate-600 font-medium hidden sm:block">
              {user?.name}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="min-w-0 flex-1 p-3 sm:p-4 md:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
