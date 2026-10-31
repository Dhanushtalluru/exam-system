import { useParams, Link } from 'react-router-dom';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { Page } from '../../components/UI';
import { fmt } from '../../utils/format';
import { printReport } from '../../utils/print';
export default function Result() {
  const { id } = useParams();
  const { data: r, error, loading } = useLoad(() => api('/user/results/' + id), [id]);
  return <Page title="Result Details" error={error} loading={loading} actions={<>{r && <button className="btn" onClick={() => printReport(r)}>Print report</button>}<Link className="btn" to="/my">Back</Link></>}>{r && <>
    <div className={'msg ' + (r.passed ? 'ok' : 'err')}><b>{r.testTitle}</b> (attempt {r.attempt}): {r.totalScore} / {r.maxMarks} - {r.passed ? 'PASSED' : 'FAILED'} (pass mark {r.passingMarks})</div>
    {r.previousAttempts && r.previousAttempts.length > 0 && <div className="qbox"><b>Previous attempts</b><div className="scroll"><table><thead><tr><th>Attempt</th><th>Submitted</th><th>Score</th><th>Result</th><th></th></tr></thead><tbody>
      {r.previousAttempts.map(p => <tr key={p.id}><td>{p.attempt}</td><td>{fmt(p.submittedAt)}</td><td>{p.resultPublished ? `${p.totalScore} / ${p.maxMarks}` : 'Not published'}</td><td>{p.resultPublished ? (p.passed ? 'Passed' : 'Failed') : '-'}</td><td>{p.resultPublished && <Link className="btn sm" to={'/my/' + p.id}>View</Link>}</td></tr>)}</tbody></table></div></div>}
    {r.answers.map((a, i) => <div className="qbox" key={a.answerId}><b>Q{i + 1}. {a.question.text}</b>
      {a.question.imageData && <img src={a.question.imageData} alt="" className="qimg sm" />}<p className="answer">{a.imageData ? <img src={a.imageData} alt="Answer picture" className="qimg" /> : (a.response || <i>No answer</i>)}</p><small>Marks: {a.marks ?? 0} / {a.question.marks}</small>
      {a.feedback && <p><b>Admin feedback:</b> {a.feedback}</p>}</div>)}</>}</Page>;
}