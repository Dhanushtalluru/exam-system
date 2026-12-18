import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { useAuth } from '../../context/AuthContext';
import { Page, Badge, Flash, Kpi, Icon } from '../../components/UI';
export default function AvailableTests() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(async () => { const [t, r] = await Promise.all([api('/tests'), api('/user/results')]); return { t, r }; });
  const [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const finished = t => t.attemptStatus && t.attemptStatus !== 'IN_PROGRESS';
  const avg = data && data.r.length ? Math.round(data.r.reduce((a, x) => a + (x.totalScore / x.maxMarks) * 100, 0) / data.r.length) : null;
  const ask = async t => {
    const reason = window.prompt(`Why do you want to retake "${t.title}"? (optional)`); if (reason === null) return;
    try { await api(`/tests/${t.id}/retake`, 'POST', { reason }); setMsg('Retake request sent. You can start again once an admin approves it.'); setErr(''); reload(); } catch (e) { setErr(e.message); setMsg(''); }
  };
  const action = t => {
    if (!finished(t)) return <Link className="btn primary" to={'/tests/' + t.id}><Icon n="play" size={14} />{t.attemptStatus ? 'Resume Test' : 'Start Test'}</Link>;
    if (t.retakeStatus === 'APPROVED') return <Link className="btn primary" to={'/tests/' + t.id}><Icon n="play" size={14} />Start Retake</Link>;
    if (t.retakeStatus === 'PENDING') return <small className="muted">Retake requested, waiting for approval</small>;
    return <><button className="btn" onClick={() => ask(t)}>Request Retake</button>{t.retakeStatus === 'DENIED' && <small className="muted"> Last request declined</small>}</>;
  };
  return <Page title="Student Dashboard" sub={`Welcome, ${user.name.split(' ')[0]}!`} error={error || err} loading={loading}><Flash m={msg} />{data && <>
    <div className="kpis">
      <Kpi icon="file" tone="blue" value={data.t.length} label="Assigned Tests" />
      <Kpi icon="clock" tone="green" value={data.t.filter(finished).length} label="Completed Tests" />
      <Kpi icon="chart" tone="sky" value={avg === null ? '-' : avg + '%'} label="Average Score" to="/my" />
    </div>
    <div className="card2"><div className="bar"><h3>My Assigned Tests</h3></div>
      <div className="tblwrap"><table className="tbl"><thead><tr><th>Test Title</th><th>Duration</th><th>Passing Marks</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {data.t.map(t => <tr key={t.id}><td><b>{t.title}</b>{t.description && <><br /><small className="muted">{t.description}</small></>}</td><td>{t.durationMinutes} min</td><td>{t.passingMarks} of {t.maxMarks}</td>
          <td><Badge s={!t.attemptStatus ? 'NOT_ATTEMPTED' : t.attemptStatus === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'SUBMITTED'} /></td><td>{action(t)}</td></tr>)}
        {!data.t.length && <tr><td colSpan="5">No tests are assigned to you right now.</td></tr>}</tbody></table></div></div></>}</Page>;
}