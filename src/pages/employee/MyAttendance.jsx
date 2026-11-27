import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, Badge, statusTone, Empty } from '../../components/ui.jsx';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function MyAttendance() {
  const [items, setItems] = useState([]);
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    api.get('/attendance/me', { params: { from, to, limit: 100 } }).then((r) => setItems(r.data.items));
  }, [from, to]);

  const workSeries = items.filter((a) => a.workMinutes > 0)
    .map((a) => ({ date: a.date, hours: +(a.workMinutes / 60).toFixed(2) })).reverse();

  const totals = items.reduce((acc, a) => {
    if (a.workMinutes) acc.hours += a.workMinutes / 60;
    if (a.status === 'late') acc.late++;
    if (a.status === 'absent') acc.absent++;
    return acc;
  }, { hours: 0, late: 0, absent: 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My Attendance</h1>
        <div className="flex items-center gap-2 text-sm">
          <input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="text-slate-400">→</span>
          <input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <p className="text-sm text-slate-500">Attendance is recorded by your administrator. This page is for viewing your records.</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card className="!p-4"><div className="text-xs text-slate-500">Total work hours</div>
          <div className="text-2xl font-bold">{totals.hours.toFixed(1)}</div></Card>
        <Card className="!p-4"><div className="text-xs text-slate-500">Late days</div>
          <div className="text-2xl font-bold text-amber-600">{totals.late}</div></Card>
        <Card className="!p-4"><div className="text-xs text-slate-500">Absent days</div>
          <div className="text-2xl font-bold text-red-600">{totals.absent}</div></Card>
      </div>

      {workSeries.length > 0 && (
        <Card>
          <h2 className="font-semibold mb-4">Working Hours</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={workSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" fontSize={10} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Bar dataKey="hours" fill="#01796F" name="Hours" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}

      <Card>
        <h2 className="font-semibold mb-4">History</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">Date</th><th className="th">In</th><th className="th">Out</th>
              <th className="th">Hours</th><th className="th">Late/OT</th><th className="th">Status</th>
            </tr></thead>
            <tbody>
              {items.map((a) => (
                <tr key={a._id}>
                  <td className="td">{a.date}</td>
                  <td className="td">{a.checkIn ? new Date(a.checkIn).toLocaleTimeString() : '—'}</td>
                  <td className="td">{a.checkOut ? new Date(a.checkOut).toLocaleTimeString() : '—'}</td>
                  <td className="td">{a.workMinutes ? `${(a.workMinutes / 60).toFixed(2)}h` : '—'}</td>
                  <td className="td text-xs text-slate-500">
                    {a.lateMinutes ? `Late ${a.lateMinutes}m ` : ''}{a.overtimeMinutes ? `OT ${a.overtimeMinutes}m` : ''}
                  </td>
                  <td className="td"><Badge tone={statusTone(a.status)}>{a.status.replace('_', ' ')}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No records in this range.</Empty>}
        </div>
      </Card>
    </div>
  );
}
