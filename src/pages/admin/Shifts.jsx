import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, Empty, Modal } from '../../components/ui.jsx';

const blank = { name: '', startTime: '', endTime: '' };

export default function Shifts() {
  const [items, setItems] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const response = await api.get('/shifts', { params: { all: true } });
      setItems(response.data.items);
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to load shifts');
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
      if (editing) await api.put(`/shifts/${editing._id}`, form);
      else await api.post('/shifts', form);
      setModal(false);
      setForm(blank);
      setMsg('');
      await load();
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to save shift');
    }
  };

  const deactivate = async (shift) => {
    if (!confirm(`Deactivate ${shift.name}?`)) return;
    try {
      await api.delete(`/shifts/${shift._id}`);
      await load();
    } catch (error) {
      setMsg(error.response?.data?.message || 'Failed to deactivate shift');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Shifts</h1>
        <button className="btn-primary" onClick={openCreate}>+ Add Shift</button>
      </div>
      {msg && <div className="text-sm text-brand-700 bg-brand-50 rounded-lg px-3 py-2">{msg}</div>}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th">Start</th>
                <th className="th">End</th>
                <th className="th">Employees</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((shift) => (
                <tr key={shift._id} className={shift.isActive ? '' : 'opacity-40'}>
                  <td className="td font-medium">{shift.name}</td>
                  <td className="td">{shift.startTime}</td>
                  <td className="td">{shift.endTime}</td>
                  <td className="td">{shift.employeeCount}</td>
                  <td className="td text-right">
                    <button
                      className="btn-secondary text-xs mr-1"
                      onClick={() => {
                        setEditing(shift);
                        setForm({ name: shift.name, startTime: shift.startTime, endTime: shift.endTime });
                        setModal(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="btn-danger text-xs"
                      disabled={shift.employeeCount > 0 || !shift.isActive}
                      onClick={() => deactivate(shift)}
                    >
                      Deactivate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No shifts.</Empty>}
        </div>
      </Card>
      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit Shift' : 'Add Shift'}
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Name *</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Start time *</label>
              <input
                className="input"
                type="time"
                required
                value={form.startTime}
                onChange={(event) => setForm({ ...form, startTime: event.target.value })}
              />
            </div>
            <div>
              <label className="label">End time *</label>
              <input
                className="input"
                type="time"
                required
                value={form.endTime}
                onChange={(event) => setForm({ ...form, endTime: event.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
