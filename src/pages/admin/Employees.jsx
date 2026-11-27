import { useEffect, useState } from 'react';
import api from '../../api/axios.js';
import { Card, Modal, Pagination, Badge, Empty } from '../../components/ui.jsx';
import CameraCapture from '../../components/CameraCapture.jsx';

const blank = { employeeCode: '', name: '', email: '', phone: '', designation: '', department: '', shift: '', joinDate: '' };

export default function Employees() {
  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [modal, setModal] = useState(false);
  const [faceFor, setFaceFor] = useState(null); // employee being face-registered
  const [form, setForm] = useState(blank);
  const [photo, setPhoto] = useState(null);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('info');

  const load = async (p = page) => {
    const res = await api.get('/employees', { params: { q, page: p, limit: 10 } });
    setItems(res.data.items); setPages(res.data.pages); setPage(res.data.page);
  };
  useEffect(() => { load(1); }, [q]);
  useEffect(() => {
    api.get('/departments', { params: { all: true } }).then((r) => setDepartments(r.data.items));
    api.get('/shifts', { params: { all: true } }).then((r) => setShifts(r.data.items));
  }, []);

  const openCreate = () => { setEditing(null); setForm(blank); setPhoto(null); setModal(true); };
  const openEdit = (e) => {
    setEditing(e);
    setForm({ employeeCode: e.employeeCode, name: e.name, email: e.email, phone: e.phone || '',
      designation: e.designation || '', department: e.department?._id || '', shift: e.shift?._id || '',
      joinDate: e.joinDate?.slice(0, 10) || '' });
    setPhoto(null); setModal(true);
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => v && fd.append(k, v));
    if (photo) fd.append('photo', photo);
    try {
      const res = editing
        ? await api.put(`/employees/${editing._id}`, fd)
        : await api.post('/employees', fd);
      setMsg(res.data.photoSkipped
        ? 'Employee saved. Photo was skipped because Cloudinary is not configured.'
        : 'Saved ✓');
      setMsgType('success');
      setModal(false); load();
    } catch (e) {
      setMsg(e.response?.data?.message || 'Save failed');
      setMsgType('error');
    }
  };

  const remove = async (e) => {
    if (!confirm(`Deactivate ${e.name}?`)) return;
    await api.delete(`/employees/${e._id}`);
    load();
  };

  const deleteFace = async (e) => {
    if (!confirm(`Permanently erase registered facial biometrics for ${e.name}? They will need to re-register before using the face kiosk.`)) return;
    try {
      await api.delete(`/employees/${e._id}/face`);
      setMsg(`Biometric face embeddings erased for ${e.name} ✓`);
      setMsgType('success');
      load();
    } catch (e) {
      setMsg(e.response?.data?.message || 'Failed to erase biometric face data');
      setMsgType('error');
    }
  };

  const saveFace = async (result) => {
    try {
      await api.post(`/employees/${faceFor._id}/face`, { embeddings: result.samples });
      setMsg(`Face registered for ${faceFor.name} ✓`);
      setMsgType('success');
    } catch (e) {
      setMsg(e.response?.data?.message || 'Face registration failed');
      setMsgType(e.response?.status === 409 ? 'warning' : 'error');
    }
    setFaceFor(null); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Employees</h1>
        <div className="flex gap-2">
          <input className="input w-56" placeholder="Search name / code / email" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-primary" onClick={openCreate}>+ Add Employee</button>
        </div>
      </div>
      {msg && <div className={`text-sm rounded-lg px-3 py-2 ${msgType === 'warning' ? 'bg-amber-50 text-amber-800' : msgType === 'error' ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-700'}`}>{msg}</div>}

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">Employee</th><th className="th">Code</th><th className="th">Department</th>
              <th className="th">Shift</th><th className="th">Face</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody>
              {items.map((e) => (
                <tr key={e._id}>
                  <td className="td">
                    <div className="flex items-center gap-3">
                      {e.photoUrl
                        ? <img src={e.photoUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
                        : <div className="w-9 h-9 rounded-full bg-slate-200 grid place-items-center text-xs font-bold">{e.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>}
                      <div>
                        <div className="font-medium">{e.name}</div>
                        <div className="text-xs text-slate-400">{e.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="td">{e.employeeCode}</td>
                  <td className="td">{e.department?.name || '—'}</td>
                  <td className="td text-xs">{e.shift ? `${e.shift.name} (${e.shift.startTime}–${e.shift.endTime})` : '—'}</td>
                  <td className="td">
                    <Badge tone={e.faceRegistered ? 'green' : 'red'}>{e.faceRegistered ? 'Registered' : 'Not registered'}</Badge>
                  </td>
                  <td className="td text-right whitespace-nowrap">
                    <button className="btn-secondary text-xs mr-1" onClick={() => openEdit(e)}>Edit</button>
                    <button className="btn-primary text-xs mr-1" onClick={() => setFaceFor(e)}>{e.faceRegistered ? 'Re-register Face' : 'Register Face'}</button>
                    {e.faceRegistered && (
                      <button className="btn-secondary text-xs mr-1 text-red-600 hover:text-red-700 border-red-200" onClick={() => deleteFace(e)} title="Erase stored facial biometrics">
                        Erase Face
                      </button>
                    )}
                    <button className="btn-danger text-xs" onClick={() => remove(e)}>Deactivate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <Empty>No employees found.</Empty>}
        </div>
        <Pagination page={page} pages={pages} onChange={load} />
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Employee' : 'Add Employee'} wide>
        <form onSubmit={submit} className="grid md:grid-cols-2 gap-4">
          <div><label className="label">Employee Code *</label>
            <input className="input" required value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} /></div>
          <div><label className="label">Full Name *</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Email *</label>
            <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Phone</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Designation</label>
            <input className="input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
          <div><label className="label">Join Date</label>
            <input className="input" type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} /></div>
          <div><label className="label">Department *</label>
            <select className="input" required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="">Select…</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select></div>
          <div><label className="label">Shift *</label>
            <select className="input" required value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })}>
              <option value="">Select…</option>
              {shifts.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
            </select></div>
          <div className="md:col-span-2"><label className="label">Photo (uploaded to Cloudinary, optimized WebP)</label>
            <input className="input" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} /></div>
          <div className="md:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn-primary">{editing ? 'Save Changes' : 'Create Employee'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!faceFor} onClose={() => setFaceFor(null)} title={`Register Face — ${faceFor?.name || ''}`} wide>
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 flex items-start gap-2.5">
            <span className="text-base">🛡️</span>
            <div>
              <div className="font-semibold text-slate-800">Live Anti-Spoofing & Biometric Privacy</div>
              <p className="mt-0.5">
                To prevent photo or video spoofing, face registration requires real-time live interaction (eye blink and head rotation).
                Static photos, phone screens, and pre-recorded videos will be automatically rejected.
              </p>
            </div>
          </div>
          <CameraCapture mode="register" onCapture={saveFace} onError={(e) => setMsg(e.message)} />
        </div>
      </Modal>
    </div>
  );
}
