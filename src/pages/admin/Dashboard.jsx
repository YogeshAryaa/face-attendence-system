import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, StatCard, Badge, statusTone, Empty } from '../../components/ui.jsx';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';

const today = () => new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [securityAlerts, setSecurityAlerts] = useState([]);

  const load = async () => {
    const res = await api.get('/dashboard/summary', { params: { from, to } });
    setData(res.data);
    try {
      const secRes = await api.get('/security/alerts?limit=5');
      setSecurityAlerts(secRes.data.items || []);
    } catch {}
  };
  useEffect(() => { load(); }, [from, to]);

  if (!data) return <div className="text-slate-400">Loading dashboard…</div>;
  const s = data.stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2 text-sm">
          <input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="text-slate-400">→</span>
          <input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Present" value={s.present} tone="green" />
        <StatCard title="Absent" value={s.absent} tone="red" />
        <StatCard title="Late" value={s.late} tone="amber" />
        <StatCard title="Checked-in now" value={s.checkedInNow} sub={`of ${s.totalEmployees}`} tone="violet" />
        <StatCard title="Half day" value={s.halfDay} tone="amber" />
        <StatCard title="On leave" value={s.onLeave} tone="violet" />
        <StatCard title="Avg work hrs" value={(s.avgWorkMinutes / 60).toFixed(1)} tone="brand" />
        <StatCard title="Attendance rate" value={`${s.attendanceRate}%`} tone="green" />
      </div>

      {securityAlerts.length > 0 && (
        <Card className="border-red-200 bg-red-50/40">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">🚨</span>
              <h2 className="font-semibold text-red-900">Recent Spoofing / Cheating Attempts</h2>
            </div>
            <span className="text-xs bg-red-100 text-red-700 font-bold px-2.5 py-1 rounded-full">
              {securityAlerts.filter((a) => !a.isRead).length} unread alerts
            </span>
          </div>
          <div className="space-y-2">
            {securityAlerts.slice(0, 3).map((alert) => (
              <div key={alert._id} className="bg-white p-3 rounded-lg border border-red-100 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-red-800">
                    {!alert.isRead && <span className="w-2 h-2 rounded-full bg-red-600 inline-block" />}
                    <span>{alert.title}</span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{alert.message}</p>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 ml-4">
                  {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="font-semibold mb-4">Daily Attendance Trend</h2>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data.dailySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" fontSize={11} />
              <YAxis fontSize={11} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="present" stackId="1" stroke="#71BC78" fill="#71BC7855" name="Present" />
              <Area type="monotone" dataKey="late" stackId="1" stroke="#f59e0b" fill="#f59e0b55" name="Late" />
              <Area type="monotone" dataKey="absent" stackId="1" stroke="#ef4444" fill="#ef444455" name="Absent" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <h2 className="font-semibold mb-4">Department-wise (Present / Late / Absent)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.departmentSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" fontSize={11} />
              <YAxis fontSize={11} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="present" fill="#71BC78" name="Present" />
              <Bar dataKey="late" fill="#f59e0b" name="Late" />
              <Bar dataKey="absent" fill="#ef4444" name="Absent" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card>
        <h2 className="font-semibold mb-4">Recent Check-ins ({data.range.from})</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">Employee</th><th className="th">Code</th><th className="th">Check-in</th>
              <th className="th">Check-out</th><th className="th">Status</th>
            </tr></thead>
            <tbody>
              {data.recent.map((r) => (
                <tr key={r._id}>
                  <td className="td font-medium">{r.employee?.name || '—'}</td>
                  <td className="td">{r.employee?.employeeCode || '—'}</td>
                  <td className="td">{r.checkIn ? new Date(r.checkIn).toLocaleTimeString() : '—'}</td>
                  <td className="td">{r.checkOut ? new Date(r.checkOut).toLocaleTimeString() : '—'}</td>
                  <td className="td"><Badge tone={statusTone(r.status)}>{r.status.replace('_', ' ')}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.recent.length && <Empty>No check-ins yet for this date.</Empty>}
        </div>
      </Card>
    </div>
  );
}
