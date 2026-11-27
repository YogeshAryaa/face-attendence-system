import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../api/axios.js';
import { Card } from '../../components/ui.jsx';

export default function Profile() {
  const { user } = useAuth();
  const emp = user?.employee;
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [msg, setMsg] = useState('');

  const changePw = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return setMsg('New passwords do not match');
    try {
      await api.post('/auth/change-password', pw);
      setMsg('Password changed ✓'); setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (e2) { setMsg(e2.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">My Profile</h1>
      {msg && <div className="text-sm text-brand-700 bg-brand-50 rounded-lg px-3 py-2">{msg}</div>}

      <Card>
        <div className="flex items-center gap-4">
          {emp?.photoUrl
            ? <img src={emp.photoUrl} alt="" className="w-20 h-20 rounded-2xl object-cover" />
            : <div className="w-20 h-20 rounded-2xl bg-slate-200 grid place-items-center text-2xl font-bold">
                {(emp?.name || user?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}
              </div>}
          <div>
            <div className="text-xl font-bold">{emp?.name || user?.name}</div>
            <div className="text-sm text-slate-500">{emp?.designation || 'Employee'} · {emp?.employeeCode}</div>
          </div>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6 text-sm">
          <div><dt className="text-slate-500 text-xs">Email</dt><dd>{emp?.email || user?.email}</dd></div>
          <div><dt className="text-slate-500 text-xs">Phone</dt><dd>{emp?.phone || '—'}</dd></div>
          <div><dt className="text-slate-500 text-xs">Department</dt><dd>{emp?.department?.name || '—'}</dd></div>
          <div><dt className="text-slate-500 text-xs">Shift</dt>
            <dd>{emp?.shift ? `${emp.shift.name} (${emp.shift.startTime}–${emp.shift.endTime})` : '—'}</dd></div>
          <div><dt className="text-slate-500 text-xs">Face registered</dt>
            <dd>{emp?.faceRegistered ? '✓ Yes' : '✗ No — contact admin'}</dd></div>
          <div><dt className="text-slate-500 text-xs">Joined</dt>
            <dd>{emp?.joinDate ? new Date(emp.joinDate).toLocaleDateString() : '—'}</dd></div>
        </dl>
        <div className="mt-5 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500 flex items-start gap-2">
          <span className="text-sm">🔒</span>
          <div>
            <span className="font-semibold text-slate-700">Biometric Privacy Protection:</span>{' '}
            Your facial recognition data is stored solely as irreversible 128-d numeric embeddings. No photo or video frames are ever recorded or retained for attendance checks. You may request your administrator to erase this biometric data at any time.
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold mb-4">Change Password</h2>
        <form onSubmit={changePw} className="space-y-3">
          <input className="input" type="password" placeholder="Current password" required
            value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <input className="input" type="password" placeholder="New password (min 6)" required
            value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          <input className="input" type="password" placeholder="Confirm new password" required
            value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          <button className="btn-primary">Update Password</button>
        </form>
      </Card>
    </div>
  );
}
