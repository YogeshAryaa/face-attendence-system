import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Badge, Card, Empty, Modal, Pagination, statusTone } from '../../components/ui.jsx';

const today = new Date().toISOString().slice(0, 10);

function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function toIso(value) {
  return value ? new Date(value).toISOString() : null;
}

export default function Attendance() {
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ employee: '', date: today, checkIn: '', checkOut: '', note: '' });
  const [msg, setMsg] = useState('');

  const load = async (nextPage = page) => {
    try {
      const response = await api.get('/attendance-admin', {
        params: { from: from || undefined, to: to || undefined, status: status || undefined, page: nextPage },
      });
      setItems(response.data.items);
      setPages(response.data.pages || 1);
      setPage(response.data.page);
      setMsg('');
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to load attendance');
    }
  };

  useEffect(() => { load(1); }, [from, to, status]);
  useEffect(() => {
    api.get('/employees', { params: { all: true } })
      .then((response) => setEmployees(response.data.items))
      .catch((error) => setMsg(error.response?.data?.message || 'Failed to load employees'));
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ employee: '', date: today, checkIn: '', checkOut: '', note: '' });
    setModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      employee: item.employee?._id || '',
      date: item.date,
      checkIn: toLocalInput(item.checkIn),
      checkOut: toLocalInput(item.checkOut),
      note: '',
    });
    setModal(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      const body = { checkIn: toIso(form.checkIn), checkOut: toIso(form.checkOut), note: form.note };
      if (editing) {
        await api.put(`/attendance-admin/${editing._id}/correct`, body);
      } else {
        await api.post('/attendance-admin/manual', {
          ...body,
          employee: form.employee,
          date: form.date,
        });
      }
      setModal(false);
      await load();
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to save attendance');
    }
  };

  const markAbsent = async () => {
    try {
      await api.post('/attendance-admin/mark-absent', null, { params: { date: today } });
      await load();
      setMsg('Attendance marked for today');
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to mark attendance');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Attendance</h1>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={markAbsent}>Mark absent / holidays</button>
          <button className="btn-primary" onClick={openNew}>+ Take attendance</button>
        </div>
      </div>
      {msg && <div className="text-sm text-brand-700 bg-brand-50 rounded-lg px-3 py-2">{msg}</div>}
      <Card>
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="text-sm">From <input className="input mt-1" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label className="text-sm">To <input className="input mt-1" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <label className="text-sm">Status
            <select className="input mt-1" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All</option>
              {['present', 'late', 'half_day', 'absent', 'on_leave', 'holiday', 'weekend'].map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}
            </select>
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">Employee</th><th className="th">Date</th><th className="th">Check in</th>
              <th className="th">Check out</th><th className="th">Work time</th><th className="th">Status</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td className="td">{item.employee?.name || '—'}<div className="text-xs text-slate-400">{item.employee?.employeeCode}</div></td>
                  <td className="td">{item.date}</td>
                  <td className="td">{item.checkIn ? new Date(item.checkIn).toLocaleTimeString() : '—'}</td>
                  <td className="td">{item.checkOut ? new Date(item.checkOut).toLocaleTimeString() : '—'}</td>
                  <td className="td">{Math.floor((item.workMinutes || 0) / 60)}h {(item.workMinutes || 0) % 60}m</td>
                  <td className="td"><Badge tone={statusTone(item.status)}>{item.status?.replace('_', ' ')}</Badge></td>
                  <td className="td text-right"><button className="btn-secondary text-xs" onClick={() => openEdit(item)}>Correct</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No attendance records found.</Empty>}
          <Pagination page={page} pages={pages} onChange={load} />
        </div>
      </Card>
      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Correct Attendance' : 'Manual Attendance Entry'}>
        <form onSubmit={submit} className="space-y-4">
          {!editing && <>
            <div><label className="label">Employee *</label>
              <select className="input" required value={form.employee} onChange={(event) => setForm({ ...form, employee: event.target.value })}>
                <option value="">Select employee</option>
                {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} ({employee.employeeCode})</option>)}
              </select>
            </div>
            <div><label className="label">Date *</label><input className="input" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></div>
          </>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Check in</label><input className="input" type="datetime-local" value={form.checkIn} onChange={(event) => setForm({ ...form, checkIn: event.target.value })} /></div>
            <div><label className="label">Check out</label><input className="input" type="datetime-local" value={form.checkOut} onChange={(event) => setForm({ ...form, checkOut: event.target.value })} /></div>
          </div>
          <div><label className="label">Note *</label><textarea className="input" rows={2} required minLength={2} maxLength={500} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
