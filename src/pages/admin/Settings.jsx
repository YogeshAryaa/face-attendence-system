import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card } from '../../components/ui.jsx';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Settings() {
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/settings').then((r) => {
      const { _id, key, createdAt, updatedAt, __v, ...rest } = r.data.settings;
      setS(rest);
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.put('/settings', s);
      setMsg('Settings saved ✓');
    } catch (e2) { setMsg(e2.response?.data?.message || 'Failed'); }
  };

  const toggleDay = (d) => setS({ ...s, workingDays: s.workingDays.includes(d) ? s.workingDays.filter((x) => x !== d) : [...s.workingDays, d].sort() });

  if (!s) return <div className="text-slate-400">Loading…</div>;

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">System Settings</h1>
      {msg && <div className="text-sm text-brand-700 bg-brand-50 rounded-lg px-3 py-2">{msg}</div>}

      <Card>
        <h2 className="font-semibold mb-4">Attendance Rules</h2>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Late grace (minutes)</label>
              <input className="input" type="number" min="0" value={s.lateGraceMinutes} onChange={(e) => setS({ ...s, lateGraceMinutes: +e.target.value })} /></div>
            <div><label className="label">Early-checkout grace (minutes)</label>
              <input className="input" type="number" min="0" value={s.earlyCheckoutGraceMinutes} onChange={(e) => setS({ ...s, earlyCheckoutGraceMinutes: +e.target.value })} /></div>
            <div><label className="label">Half-day below (work hours)</label>
              <input className="input" type="number" step="0.5" min="0" value={s.halfDayMinWorkHours} onChange={(e) => setS({ ...s, halfDayMinWorkHours: +e.target.value })} /></div>
            <div><label className="label">Overtime threshold (minutes)</label>
              <input className="input" type="number" min="0" value={s.overtimeThresholdMinutes} onChange={(e) => setS({ ...s, overtimeThresholdMinutes: +e.target.value })} /></div>
            <div><label className="label">Auto mark absent at (server time)</label>
              <input className="input" type="time" value={s.absentMarkTime} onChange={(e) => setS({ ...s, absentMarkTime: e.target.value })} /></div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.autoMarkAbsent} onChange={(e) => setS({ ...s, autoMarkAbsent: e.target.checked })} />
                Auto-mark absent / leave / holiday
              </label>
            </div>
          </div>

          <div>
            <label className="label">Working days</label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d, i) => (
                <button type="button" key={d} onClick={() => toggleDay(i)}
                  className={`px-3 py-1.5 rounded-lg text-sm ${s.workingDays.includes(i) ? 'bg-brand-600 text-white' : 'bg-slate-200'}`}>
                  {d}
                </button>
              ))}
            </div>
          </div>

          <h2 className="font-semibold pt-2">Face Recognition</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Match threshold (0.2–0.9, lower = stricter)</label>
              <input className="input" type="number" step="0.05" min="0.2" max="0.9" value={s.faceMatchThreshold}
                onChange={(e) => setS({ ...s, faceMatchThreshold: +e.target.value })} /></div>
            <div><label className="label">Stored embeddings per employee</label>
              <input className="input" type="number" min="1" max="10" value={s.maxEmbeddingsPerEmployee}
                onChange={(e) => setS({ ...s, maxEmbeddingsPerEmployee: +e.target.value })} /></div>
          </div>

          <div className="flex justify-end">
            <button className="btn-primary">Save Settings</button>
          </div>
        </form>
      </Card>

      <AuditLogs />
    </div>
  );
}

function AuditLogs() {
  const [items, setItems] = useState([]);
  useEffect(() => { api.get('/settings/audit-logs').then((r) => setItems(r.data.items)); }, []);
  return (
    <Card>
      <h2 className="font-semibold mb-4">Recent Audit Logs</h2>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className="th">When</th><th className="th">User</th><th className="th">Action</th><th className="th">Entity</th></tr></thead>
          <tbody>
            {items.map((l) => (
              <tr key={l._id}>
                <td className="td whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="td">{l.userName}</td>
                <td className="td font-mono text-xs">{l.action}</td>
                <td className="td text-xs text-slate-500">{l.entity} {l.entityId?.slice(-6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
