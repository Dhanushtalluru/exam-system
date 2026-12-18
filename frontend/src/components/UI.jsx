import { Link } from 'react-router-dom';
const D = {
  cap: 'M22 9 12 4 2 9l10 5 10-5z M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5 M22 9v6', home: 'M3 10.5 12 3l9 7.5V21H3z M9 21v-6h6v6',
  file: 'M6 2h9l5 5v15H6z M14 2v6h6 M9 13h7 M9 17h7', check: 'M4 4h16v16H4z M8 12l3 3 5-6',
  users: 'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M21 20v-2a4 4 0 0 0-3-3.9 M16 3.1a3.5 3.5 0 0 1 0 6.8',
  retake: 'M20 11a8 8 0 0 0-14-4.5L4 9 M4 4v5h5 M4 13a8 8 0 0 0 14 4.5L20 15 M20 20v-5h-5', chart: 'M4 20V10 M10 20V4 M16 20v-8 M22 20H2',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l3 2',
  layers: 'M12 3 3 8l9 5 9-5z M3 13l9 5 9-5', moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10 M12 1v3 M12 20v3 M4.2 4.2l2.1 2.1 M17.7 17.7l2.1 2.1 M1 12h3 M20 12h3 M4.2 19.8l2.1-2.1 M17.7 6.3l2.1-2.1',
  send: 'M22 2 11 13 M22 2l-7 20-4-9-9-4z', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 11v5 M12 8h.01', edit: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18 M8 6V4h8v2 M6 6l1 15h10l1-15 M10 10v7 M14 10v7', play: 'M6 4l14 8-14 8z', plus: 'M12 5v14 M5 12h14', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', ok: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M8 12l3 3 5-6'
};
export const Icon = ({ n, size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={D[n]} /></svg>;
export const Badge = ({ s }) => (s ? <span className={'badge ' + s}>{String(s).replaceAll('_', ' ')}</span> : '-');
export const Flash = ({ m }) => (m ? <div className="msg ok">{m}</div> : null);
export const Card = ({ n, l, to }) => <Link to={to} className="card"><b>{n}</b><span>{l}</span></Link>;
export const Kpi = ({ icon, tone, value, label, to }) => {
  const body = <><span className={'kico ' + tone}><Icon n={icon} size={24} /></span><span><b>{value}</b><small>{label}</small></span></>;
  return to ? <Link to={to} className="kpi">{body}</Link> : <div className="kpi">{body}</div>;
};
export function Page({ title, sub, error, loading, actions, children }) {
  return <div><div className="bar"><h2>{title}</h2><div className="row">{actions}</div></div>{sub && <p className="muted pagesub">{sub}</p>}
    {error && <div className="msg err">{error}</div>}{loading ? <p>Loading...</p> : children}</div>;
}