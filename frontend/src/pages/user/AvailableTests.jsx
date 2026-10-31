import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { Page, Badge, Flash } from '../../components/UI';
export default function AvailableTests() {
  const { data, error, loading, reload } = useLoad(() => api('/tests'));
  const [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const ask = async t => {
    const reason = window.prompt(`Why do you want to retake "${t.title}"? (optional)`); if (reason === null) return;
    try { await api(`/tests/${t.id}/retake`, 'POST', { reason }); setMsg('Retake request sent. You can start again once an admin approves it.'); setErr(''); reload(); } catch (e) { setErr(e.message); setMsg(''); }
  };
  const action = t => {
    const done = t.attemptStatus && t.attemptStatus !== 'IN_PROGRESS';
    if (!done) return <Link className="btn sm primary" to={'/tests/' + t.id}>{t.attemptStatus ? 'Resume' : 'View and start'}</Link>;
    if (t.retakeStatus === 'APPROVED') return <Link className="btn sm primary" to={'/tests/' + t.id}>Retake approved, start</Link>;
    if (t.retakeStatus === 'PENDING') return <><Badge s="SUBMITTED" /><small className="muted">Retake requested, waiting for approval</small></>;
    return <><Badge s="SUBMITTED" />{t.retakeStatus === 'DENIED' && <small className="muted">Your last retake request was declined</small>}<button className="btn sm" onClick={() => ask(t)}>Request retake</button></>;
  };
  return <Page title="Available Tests" error={error || err} loading={loading}><Flash m={msg} />{data && <>
    <p className="muted">{data.length ? 'Open a test to read its instructions before you start. A finished test can be taken again only after an admin approves your retake request.' : 'No tests are assigned to you right now.'}</p>
    <div className="cards">{data.map(t => <div className="card tcard" key={t.id}><b>{t.title}</b>{t.description && <span>{t.description}</span>}
      <small>{t.durationMinutes} min, {t.questionCount} questions, {t.maxMarks} marks</small>{action(t)}</div>)}</div></>}</Page>;
}