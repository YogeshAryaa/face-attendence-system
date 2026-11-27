import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, Empty, Modal } from '../../components/ui.jsx';

const blank = { name: '', date: '', recurring: false };

export default function Holidays() {
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const response = await api.get('/holidays');
      setItems(response.data.items);
      setMsg('');
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to load holidays');
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(blank);
    setModal(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      if (editing) await api.put(`/holidays/${editing._id}`, form);
      else await api.post('/holidays', form);
      setModal(false);
      await load();
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to save holiday');
    }
  };

  const remove = async (holiday) => {
    if (!confirm(`Delete ${holiday.name}?`)) return;
    try {
      await api.delete(`/holidays/${holiday._id}`);
      await load();
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to delete holiday');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Holidays</h1>
        <button className="btn-primary" onClick={openCreate}>+ Add Holiday</button>
      </div>
      {msg && <div className="text-sm text-brand-700 bg-brand-50 rounded-lg px-3 py-2">{msg}</div>}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">Date</th><th className="th">Repeats yearly</th><th className="th text-right">Actions</th></tr></thead>
            <tbody>
              {items.map((holiday) => (
                <tr key={holiday._id}>
                  <td className="td font-medium">{holiday.name}</td>
                  <td className="td">{holiday.date}</td>
                  <td className="td">{holiday.recurring ? 'Yes' : 'No'}</td>
                  <td className="td text-right">
                    <button className="btn-secondary text-xs mr-1" onClick={() => {
                      setEditing(holiday);
                      setForm({ name: holiday.name, date: holiday.date, recurring: holiday.recurring });
                      setModal(true);
                    }}>Edit</button>
                    <button className="btn-danger text-xs" onClick={() => remove(holiday)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No holidays configured.</Empty>}
        </div>
      </Card>
      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Holiday' : 'Add Holiday'}>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label">Name *</label><input className="input" required minLength={2} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div>
          <div><label className="label">Date *</label><input className="input" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.recurring} onChange={(event) => setForm({ ...form, recurring: event.target.checked })} />
            Repeat this holiday every year
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
