import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import EmployeeLayout from './layouts/EmployeeLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

import Dashboard from './pages/admin/Dashboard.jsx';
import Employees from './pages/admin/Employees.jsx';
import Departments from './pages/admin/Departments.jsx';
import Shifts from './pages/admin/Shifts.jsx';
import Attendance from './pages/admin/Attendance.jsx';
import AttendanceKiosk from './pages/admin/AttendanceKiosk.jsx';
import LeavesAdmin from './pages/admin/LeavesAdmin.jsx';
import Holidays from './pages/admin/Holidays.jsx';
import Reports from './pages/admin/Reports.jsx';
import Settings from './pages/admin/Settings.jsx';

import MyAttendance from './pages/employee/MyAttendance.jsx';
import MyLeaves from './pages/employee/MyLeaves.jsx';
import Profile from './pages/employee/Profile.jsx';

const HomeRedirect = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/me'} replace />;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<ProtectedRoute role="admin" />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="employees" element={<Employees />} />
          <Route path="departments" element={<Departments />} />
          <Route path="shifts" element={<Shifts />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="kiosk" element={<AttendanceKiosk />} />
          <Route path="leaves" element={<LeavesAdmin />} />
          <Route path="holidays" element={<Holidays />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="employee" />}>
        <Route path="/me" element={<EmployeeLayout />}>
          <Route index element={<Navigate to="attendance" replace />} />
          <Route path="attendance" element={<MyAttendance />} />
          <Route path="leaves" element={<MyLeaves />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
