import { useState, useEffect } from 'react';
import api from '../../api/axios.js';
import { Card } from '../../components/ui.jsx';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';

const today = () => new Date().toISOString().slice(0, 10);

export default function Reports() {
  const [range, setRange] = useState({ from: today().slice(0, 8) + '01', to: today() });
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState([]);
  const [series, setSeries] = useState([]);

  useEffect(() => {
    api.get('/departments', { params: { all: true } }).then((r) => setDepartments(r.data.items));
  }, []);

  const load = async () => {
    const res = await api.get('/dashboard/summary', { params: { ...range } });
    setSeries(res.data.dailySeries);
  };
  useEffect(() => { load(); }, [range]);

  const exportFile = (fmt) => {
    const token = localStorage.getItem('fat_token');
    const params = new URLSearchParams({ ...range, department });
    fetch(`${import.meta.env.VITE_API_URL || '/api'}/reports/attendance.${fmt}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `attendance-${today()}.${fmt}`;
        a.click();
      });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Reports & Exports</h1>
      <Card className="!p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div><label className="label">From</label>
            <input type="date" className="input w-auto" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
          <div><label className="label">To</label>
            <input type="date" className="input w-auto" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
          <div><label className="label">Department</label>
            <select className="input w-48" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">All</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select></div>
          <button className="btn-primary" onClick={load}>Apply</button>
          <div className="ml-auto flex gap-2">
            <button className="btn-secondary" onClick={() => exportFile('csv')}>⬇ Export CSV/Excel</button>
            <button className="btn-secondary" onClick={() => exportFile('pdf')}>⬇ Export PDF</button>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold mb-4">Daily Summary — {range.from} → {range.to}</h2>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={series}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" fontSize={11} />
            <YAxis fontSize={11} allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="present" fill="#71BC78" name="Present" />
            <Bar dataKey="late" fill="#f59e0b" name="Late" />
            <Bar dataKey="absent" fill="#ef4444" name="Absent" />
          </BarChart>
        </ResponsiveContainer>
        <p className="text-xs text-slate-400 mt-2">
          CSV opens directly in Excel (UTF-8 with BOM). PDF report is landscape A4 with up to 20,000 records.
        </p>
      </Card>
    </div>
  );
}
