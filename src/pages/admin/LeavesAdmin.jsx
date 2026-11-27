import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Badge, Card, Empty, Modal, statusTone } from '../../components/ui.jsx';

export default function LeavesAdmin() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('pending');
  const [reviewing, setReviewing] = useState(null);
  const [decision, setDecision] = useState('approved');
  const [adminNote, setAdminNote] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const response = await api.get('/leaves-admin', { params: { status: status || undefined } });
      setItems(response.data.items);
      setMsg('');
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to load leave applications');
    }
  };

  useEffect(() => { load(); }, [status]);

  const review = async (event) => {
    event.preventDefault();
    try {
      await api.put(`/leaves-admin/${reviewing._id}/status`, { status: decision, adminNote });
      setReviewing(null);
      await load();
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to review leave');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Leave Applications</h1>
        <select className="input w-auto" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {['pending', 'approved', 'rejected'].map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      {msg && <div className="text-sm text-brand-700 bg-brand-50 rounded-lg px-3 py-2">{msg}</div>}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">Employee</th><th className="th">Type</th><th className="th">Dates</th>
              <th className="th">Days</th><th className="th">Reason</th><th className="th">Status</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {items.map((leave) => (
                <tr key={leave._id}>
                  <td className="td">{leave.employee?.name || '—'}<div className="text-xs text-slate-400">{leave.employee?.employeeCode}</div></td>
                  <td className="td capitalize">{leave.type}</td>
                  <td className="td whitespace-nowrap">{leave.from} – {leave.to}</td>
                  <td className="td">{leave.days}</td>
                  <td className="td max-w-[240px]">{leave.reason}</td>
                  <td className="td"><Badge tone={statusTone(leave.status)}>{leave.status}</Badge></td>
                  <td className="td text-right">
                    {leave.status === 'pending' && (
                      <button className="btn-secondary text-xs" onClick={() => {
                        setReviewing(leave);
                        setDecision('approved');
                        setAdminNote('');
                      }}>Review</button>
                    )}
                    {leave.adminNote && <div className="text-xs text-slate-400 mt-1">{leave.adminNote}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No leave applications.</Empty>}
        </div>
      </Card>
      <Modal open={Boolean(reviewing)} onClose={() => setReviewing(null)} title="Review Leave Application">
        <form onSubmit={review} className="space-y-4">
          <p className="text-sm text-slate-600">{reviewing?.employee?.name} · {reviewing?.from} – {reviewing?.to}</p>
          <div><label className="label">Decision</label>
            <select className="input" value={decision} onChange={(event) => setDecision(event.target.value)}>
              <option value="approved">Approve</option>
              <option value="rejected">Reject</option>
            </select>
          </div>
          <div><label className="label">Admin note</label><textarea className="input" rows={3} maxLength={500} value={adminNote} onChange={(event) => setAdminNote(event.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setReviewing(null)}>Cancel</button>
            <button className="btn-primary">Save review</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
