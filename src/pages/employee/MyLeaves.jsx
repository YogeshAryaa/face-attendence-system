import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, Modal, Badge, statusTone, Empty } from '../../components/ui.jsx';

export default function MyLeaves() {
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ type: 'casual', from: '', to: '', reason: '' });
  const [err, setErr] = useState('');

  const load = () => api.get('/leaves/me').then((r) => setItems(r.data.items));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try {
      await api.post('/leaves', form);
      setModal(false); setForm({ type: 'casual', from: '', to: '', reason: '' }); load();
    } catch (e2) { setErr(e2.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My Leaves</h1>
        <button className="btn-primary" onClick={() => setModal(true)}>+ Apply Leave</button>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Type</th><th className="th">From</th><th className="th">To</th><th className="th">Days</th><th className="th">Reason</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody>
              {items.map((l) => (
                <tr key={l._id}>
                  <td className="td capitalize">{l.type}</td>
                  <td className="td">{l.from}</td>
                  <td className="td">{l.to}</td>
                  <td className="td">{l.days}</td>
                  <td className="td max-w-[220px] truncate">{l.reason}</td>
                  <td className="td"><Badge tone={statusTone(l.status)}>{l.status}</Badge></td>
                  <td className="td text-right">
                    {l.status === 'pending' && (
                      <button className="btn-danger text-xs" onClick={async () => { await api.delete(`/leaves/${l._id}`); load(); }}>Withdraw</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!items.length && <Empty>No leave applications yet.</Empty>}
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title="Apply for Leave">
        <form onSubmit={submit} className="space-y-4">
          {err && <div className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{err}</div>}
          <div><label className="label">Type</label>
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {['casual', 'sick', 'earned', 'unpaid'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">From *</label>
              <input className="input" type="date" required value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} /></div>
            <div><label className="label">To *</label>
              <input className="input" type="date" required value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div>
          </div>
          <div><label className="label">Reason *</label>
            <textarea className="input" rows={3} required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn-primary">Submit</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
