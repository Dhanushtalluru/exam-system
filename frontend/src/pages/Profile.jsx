import { useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Page, Flash } from '../components/UI';
import { readSquare } from '../utils/image';
export default function Profile() {
  const { user, login } = useAuth();
  const [name, setName] = useState(user.name), [password, setPassword] = useState(''), [photo, setPhoto] = useState(user.photo || ''), [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const pick = async file => { if (!file) return; try { setPhoto(await readSquare(file, 320)); setErr(''); } catch (x) { setErr(x.message); } };
  const save = async e => {
    e.preventDefault();
    try { const r = await api('/auth/me', 'PUT', { name, password, photo }); login({ ...user, name: r.name, photo: r.photo || null }); setPassword(''); setMsg('Details updated'); setErr(''); }
    catch (x) { setErr(x.message); setMsg(''); }
  };
  return <Page title="Edit Details" error={err}><Flash m={msg} />
    <form className="qbox form" onSubmit={save} style={{ maxWidth: 480 }}>
      <div className="who">{photo ? <img className="photo-sq lg" src={photo} alt="Profile" /> : <div className="photo-sq lg ph"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" /></svg></div>}
        <div className="row"><label className="btn sm">{photo ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" hidden onChange={e => { pick(e.target.files[0]); e.target.value = ''; }} /></label>
          {photo && <button type="button" className="btn sm" onClick={() => setPhoto('')}>Remove photo</button>}</div></div>
      <small className="muted">Your photo is cropped to a square and shown with your name at the top right of the exam screen. Without a photo, a default picture is shown. Choose Save changes to keep them.</small>
      <label>Name<input required value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Email<input disabled value={user.email} /></label>
      <label>Role<input disabled value={user.role} /></label>
      <label>New password (optional)<input type="password" minLength={6} placeholder="Leave blank to keep current" value={password} onChange={e => setPassword(e.target.value)} /></label>
      <div className="row"><button className="btn primary">Save changes</button></div></form></Page>;
}

