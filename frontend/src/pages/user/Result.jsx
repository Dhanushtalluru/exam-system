import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { Page, Icon } from '../../components/UI';
import { fmt } from '../../utils/format';
import { printReport } from '../../utils/print';
export default function Result() {
  const { id } = useParams();
  const { data: r, error, loading } = useLoad(() => api('/user/results/' + id), [id]);
  const [tab, setTab] = useState('feedback');
  const pct = r && r.maxMarks ? Math.round((r.totalScore / r.maxMarks) * 100) : 0;
  const topics = {};
  if (r) r.answers.forEach(a => { const t = a.question.topic || 'General', g = (topics[t] = topics[t] || { n: 0, got: 0, max: 0 }); g.n++; g.max += a.question.marks; g.got += a.marks || 0; });
  const show = a => (a.imageData ? <img src={a.imageData} alt="Your answer" className="qimg sm" /> : (a.response || '-').replace(/\n/g, ', '));
  return <Page title="Test Result" error={error} loading={loading} actions={<>{r && <button className="btn" onClick={() => printReport(r)}>Print report</button>}<Link className="btn" to="/my">Back</Link></>}>{r && <>
    <div className="banner2"><Icon n="ok" size={28} /><div><b>Result Published</b>Your marks and feedback are now available.</div></div>
    <div className="rcard"><Icon n="file" size={34} /><div className="grow"><h3>{r.testTitle}</h3><small className="muted">Attempt {r.attempt}, attempted on {fmt(r.submittedAt)}</small></div>
      <div className="rs"><small>Score</small><b>{r.totalScore} / {r.maxMarks}</b></div><div className="rs"><small>Percentage</small><b>{pct}%</b></div>
      <span className={'badge ' + (r.passed ? 'EVALUATED' : 'FAILED')}>{r.passed ? 'Passed' : 'Failed'}</span></div>
    <div className="tabs"><button className={tab === 'feedback' ? 'on' : ''} onClick={() => setTab('feedback')}>Question-wise Feedback</button><button className={tab === 'summary' ? 'on' : ''} onClick={() => setTab('summary')}>Summary</button></div>
    {tab === 'feedback' && <div className="card2"><div className="tblwrap"><table className="tbl"><thead><tr><th>Q.No</th><th>Question</th><th>Your Answer</th><th>Marks</th><th>Feedback</th></tr></thead><tbody>
      {r.answers.map((a, i) => <tr key={a.answerId}><td>{i + 1}</td><td>{a.question.text}</td><td>{show(a)}</td>
        <td className={a.marks === a.question.marks ? 'm-good' : a.marks > 0 ? 'm-part' : 'm-zero'}>{a.marks ?? 0} / {a.question.marks}</td><td>{a.feedback || '-'}</td></tr>)}</tbody></table></div></div>}
    {tab === 'summary' && <>
      <div className="card2"><h3>Scores by topic</h3><div className="tblwrap"><table className="tbl"><thead><tr><th>Topic</th><th>Questions</th><th>Marks</th></tr></thead><tbody>
        {Object.entries(topics).map(([t, g]) => <tr key={t}><td>{t}</td><td>{g.n}</td><td>{g.got} / {g.max}</td></tr>)}</tbody></table></div></div>
      {r.previousAttempts && r.previousAttempts.length > 0 && <div className="card2"><h3>Previous attempts</h3><div className="tblwrap"><table className="tbl"><thead><tr><th>Attempt</th><th>Submitted</th><th>Score</th><th>Result</th><th></th></tr></thead><tbody>
        {r.previousAttempts.map(p => <tr key={p.id}><td>{p.attempt}</td><td>{fmt(p.submittedAt)}</td><td>{p.resultPublished ? `${p.totalScore} / ${p.maxMarks}` : 'Not published'}</td><td>{p.resultPublished ? (p.passed ? 'Passed' : 'Failed') : '-'}</td><td>{p.resultPublished && <Link className="btn sm" to={'/my/' + p.id}>View</Link>}</td></tr>)}</tbody></table></div></div>}</>}</>}</Page>;
}