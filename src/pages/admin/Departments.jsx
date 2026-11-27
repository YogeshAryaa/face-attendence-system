import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, Modal, Empty } from '../../components/ui.jsx';

export default function Departments() {
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [editing, setEditing] = useState(null);

  const load = () => api.get('/departments', { params: { all: true } }).then((r) => setItems(r.data.items));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (editing) await api.put(`/departments/${editing._id}`, form);
    else await api.post('/departments', form);
    setModal(false); setForm({ name: '', description: '' }); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Departments</h1>
        <button className="btn-primary" onClick={() => { setEditing(null); setForm({ name: '', description: '' }); setModal(true); }}>+ Add</button>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">Description</th><th className="th">Employees</th><th className="th text-right">Actions</th></tr></thead>
            <tbody>
              {items.map((d) => (
                <tr key={d._id} className={d.isActive ? '' : 'opacity-40'}>
                  <td className="td font-medium">{d.name}</td>
                  <td className="td text-slate-500">{d.description || '—'}</td>
                  <td className="td">{d.employeeCount}</td>
                  <td className="td text-right">
                    <button className="btn-secondary text-xs mr-1" onClick={() => { setEditing(d); setForm({ name: d.name, description: d.description }); setModal(true); }}>Edit</button>
                    <button className="btn-danger text-xs" disabled={d.employeeCount > 0} onClick={async () => { if (confirm('Deactivate?')) { await api.delete(`/departments/${d._id}`); load(); } }}>Deactivate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!items.length && <Empty>No departments.</Empty>}
      </Card>
      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Department' : 'Add Department'}>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label">Name *</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Description</label><input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
