import { useState } from 'react';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { Page, Badge, Flash } from '../../components/UI';
import { fmt } from '../../utils/format';
export default function Retakes() {
  const [st, setSt] = useState('PENDING');
  const { data, error, loading, reload } = useLoad(() => api('/admin/retakes' + (st ? '?status=' + st : '')), [st]);
  const [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const decide = async (r, approve) => {
    const note = window.prompt(approve ? 'Optional note for the student:' : 'Reason for declining (optional):'); if (note === null) return;
    try { await api('/admin/retakes/' + r.id, 'PUT', { approve, note }); setMsg(approve ? 'Retake approved. The student can start the test again.' : 'Retake request declined.'); setErr(''); reload(); } catch (e) { setErr(e.message); setMsg(''); }
  };
  return <Page title="Retake Requests" error={error || err} loading={loading} actions={<select value={st} onChange={e => setSt(e.target.value)}>
    <option value="PENDING">Waiting for a decision</option><option value="APPROVED">Approved</option><option value="DENIED">Declined</option><option value="USED">Used</option><option value="">All</option></select>}><Flash m={msg} />
    {data && <div className="scroll"><table><thead><tr><th>Student</th><th>Test</th><th>Attempts</th><th>Last score</th><th>Reason</th><th>Requested</th><th>Status</th><th></th></tr></thead><tbody>
      {data.map(r => <tr key={r.id}><td>{r.userName}<br /><small>{r.userEmail}</small></td><td>{r.testTitle}</td><td>{r.attempts}</td><td>{r.lastScore === null ? '-' : `${r.lastScore} / ${r.maxMarks}`}</td>
        <td>{r.reason || '-'}</td><td>{fmt(r.requestedAt)}</td><td><Badge s={r.status} />{r.note && <><br /><small>{r.note}</small></>}</td>
        <td className="row">{r.status === 'PENDING' && <><button className="btn sm primary" onClick={() => decide(r, true)}>Approve</button><button className="btn sm danger" onClick={() => decide(r, false)}>Decline</button></>}</td></tr>)}
      {!data.length && <tr><td colSpan="8">No retake requests.</td></tr>}</tbody></table></div>}</Page>;
}