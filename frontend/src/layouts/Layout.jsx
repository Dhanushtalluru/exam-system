import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon } from '../components/UI';
export default function Layout() {
  const { user, logout } = useAuth(); const nav = useNavigate(); const ref = useRef();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme); }, [theme]);
  useEffect(() => {
    const out = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }, esc = e => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc); };
  }, []);
  const admin = user.role === 'ADMIN', home = admin ? '/admin' : '/tests';
  const links = admin ? [['/admin', 'Dashboard', 'home', true], ['/admin/tests', 'Tests', 'file'], ['/admin/submissions', 'Submissions / Marking', 'check'], ['/admin/retakes', 'Retakes', 'retake'], ['/admin/users', 'Users', 'users']]
    : [['/tests', 'Dashboard', 'home'], ['/my', 'My Results', 'chart'], ['/profile', 'My Profile', 'user']];
  return <div className="shell">
    <aside className="sidebar">
      <Link to={home} className="brand"><span className="brandmark"><Icon n="cap" size={30} /></span><span><b>ExamPortal</b><small>{admin ? 'Administrator' : 'Student'}</small></span></Link>
      <nav>{links.map(([to, t, ic, end]) => <NavLink key={to} to={to} end={!!end}><Icon n={ic} size={18} />{t}</NavLink>)}</nav>
      <div className="sidefoot"><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms and Conditions</Link></div>
    </aside>
    <div className="content">
      <div className="topbar"><span className="grow" />
        <button type="button" className="iconbtn" title="Switch theme" aria-label="Switch theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon n={theme === 'dark' ? 'sun' : 'moon'} size={18} /></button>
        <div className="menu" ref={ref}>
          <button className="user-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {user.photo ? <img className="avatar img" src={user.photo} alt="" /> : <span className="avatar">{user.name?.[0]?.toUpperCase()}</span>}<span className="uname">{user.name}</span> ▾</button>
          {open && <div className="dropdown" role="menu"><div className="meta">{user.email}</div>
            <Link to={home} onClick={() => setOpen(false)}>Dashboard</Link><Link to="/profile" onClick={() => setOpen(false)}>Edit Details</Link>
            <button className="out" onClick={() => { logout(); nav('/login'); }}>Logout</button></div>}
        </div></div>
      <main><Outlet /></main>
    </div></div>;
}