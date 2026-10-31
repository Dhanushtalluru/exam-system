import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fmt } from '../../utils/format';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { Page, Badge, Flash } from '../../components/UI';
import { printReport } from '../../utils/print';
const isManual = a => a.question.type === 'SHORT_ANSWER' || a.question.type === 'DESCRIPTIVE' || a.question.type === 'PICTURE';
export default function Evaluate() {
  const { id } = useParams();
  const { data, error, loading, reload } = useLoad(() => api('/admin/submissions/' + id), [id]);
  const [edits, setEdits] = useState({}), [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const ed = (aid, k, v) => setEdits(p => ({ ...p, [aid]: { ...p[aid], [k]: v } }));
  const locked = data && (data.resultPublished || data.status === 'IN_PROGRESS');
  const act = async (fn, ok) => { try { await fn(); setMsg(ok); setErr(''); setEdits({}); reload(); } catch (e) { setErr(e.message); setMsg(''); } };
  const save = () => {
    const items = data.answers.filter(isManual).map(a => { const e = edits[a.answerId] || {}; return { answerId: a.answerId, marks: e.marks ?? a.marks, feedback: e.feedback ?? a.feedback ?? '' }; })
      .filter(i => i.marks !== null && i.marks !== undefined && i.marks !== '').map(i => ({ ...i, marks: +i.marks }));
    if (!items.length) return setErr('Enter marks for at least one answer');
    act(() => api(`/admin/submissions/${id}/evaluate`, 'PUT', { answers: items }), 'Evaluation saved');
  };
  return <Page title="Evaluate Submission" error={error || err} loading={loading} actions={data && <button className="btn" onClick={() => printReport(data)}>Print report</button>}><Flash m={msg} />{data && <>
    {data.userPhoto && <img src={data.userPhoto} alt="" className="photo" />}<p><b>{data.userName}</b> ({data.userEmail}) - {data.testTitle} (attempt {data.attempt}) <Badge s={data.status} /> · Score: <b>{data.totalScore} / {data.maxMarks}</b> (pass {data.passingMarks})</p>
    {data.previousAttempts && data.previousAttempts.length > 0 && <div className="qbox"><b>Previous attempts by this student</b><div className="scroll"><table><thead><tr><th>Attempt</th><th>Submitted</th><th>Score</th><th>Status</th><th></th></tr></thead><tbody>
      {data.previousAttempts.map(p => <tr key={p.id}><td>{p.attempt}</td><td>{fmt(p.submittedAt)}</td><td>{p.totalScore} / {p.maxMarks}</td><td><Badge s={p.status} /></td><td><Link className="btn sm" to={'/admin/submissions/' + p.id}>Open</Link></td></tr>)}</tbody></table></div></div>}
    {data.answers.map((a, i) => <div className="qbox" key={a.answerId}>
      <b>Q{i + 1}. {a.question.text}</b> <small>[{a.question.type}, {a.question.marks} marks]</small>
      {a.question.imageData && <img src={a.question.imageData} alt="" className="qimg sm" />}<p className="answer">{a.imageData ? <img src={a.imageData} alt="Answer picture" className="qimg" /> : (a.response || <i>No answer</i>)}</p>
      {isManual(a) ? <div className="row"><label>Marks (max {a.question.marks})<input type="number" min="0" max={a.question.marks} step="0.5" disabled={locked}
          value={edits[a.answerId]?.marks ?? a.marks ?? ''} onChange={e => ed(a.answerId, 'marks', e.target.value)} /></label>
        <label style={{ flex: 1 }}>Feedback<input disabled={locked} value={edits[a.answerId]?.feedback ?? a.feedback ?? ''} onChange={e => ed(a.answerId, 'feedback', e.target.value)} /></label></div>
        : <small>Auto-graded: {a.marks ?? 0} / {a.question.marks} · Correct answer: {a.question.correctAnswer}</small>}
    </div>)}
    {!locked && <div className="row"><button className="btn" onClick={save}>Save evaluation</button></div>}
    {data.status === 'EVALUATED' && !data.resultPublished && <button className="btn primary" onClick={() => window.confirm('Publish result? The student will see marks and feedback.') && act(() => api('/admin/results/' + id + '/publish', 'POST'), 'Result published')}>Finalize & publish result</button>}
    {data.resultPublished && <div className="msg ok">Result published to student.</div>}</>}</Page>;
}