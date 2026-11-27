import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';

const NAV = [
  { to: '/me/attendance', label: 'My Attendance' },
  { to: '/me/leaves', label: 'My Leaves' },
  { to: '/me/profile', label: 'Profile' },
];

export default function EmployeeLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const doLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="min-h-screen">
      <header className="bg-gradient-to-r from-slate-950 to-brand-900 text-white px-4 py-3 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3">
        <Brand size="sm" />
        <nav className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) =>
                `whitespace-nowrap px-3 py-1.5 rounded-lg text-sm transition ${isActive ? 'bg-brand-600' : 'hover:bg-white/10'}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="min-w-0 text-right">
            <div className="max-w-36 truncate text-sm font-medium">{user?.employee?.name || user?.name}</div>
            <div className="max-w-36 truncate text-xs text-slate-400">{user?.employee?.designation}</div>
          </div>
          <button onClick={doLogout} className="btn-secondary shrink-0 text-xs">Logout</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-3 sm:p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}
