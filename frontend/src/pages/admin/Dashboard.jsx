import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import useLoad from '../../hooks/useLoad';
import { Page, Kpi, Badge, Icon } from '../../components/UI';
export default function Dashboard() {
  const { data, error, loading } = useLoad(async () => { const [t, s, u] = await Promise.all([api('/admin/tests'), api('/admin/submissions'), api('/admin/users')]); return { t, s, u }; });
  const done = data ? data.s.filter(x => x.status === 'EVALUATED' && x.maxMarks) : [];
  const avg = done.length ? Math.round(done.reduce((a, x) => a + (x.totalScore / x.maxMarks) * 100, 0) / done.length) : null;
  const recent = data ? [...data.t].sort((a, b) => b.id - a.id).slice(0, 5) : [];
  return <Page title="Admin Dashboard" sub="Manage tests, questions, users and results." error={error} loading={loading}>{data && <>
    <div className="kpis">
      <Kpi icon="users" tone="blue" value={data.u.length} label="Total Students" to="/admin/users" />
      <Kpi icon="file" tone="sky" value={data.t.length} label="Total Tests" to="/admin/tests" />
      <Kpi icon="layers" tone="amber" value={data.t.reduce((a, x) => a + x.questionCount, 0)} label="Total Questions" to="/admin/tests" />
      <Kpi icon="chart" tone="violet" value={avg === null ? '-' : avg + '%'} label="Average Score" to="/admin/submissions" />
      <Kpi icon="check" tone="green" value={data.s.filter(x => x.status === 'PENDING_EVALUATION').length} label="Pending Marking" to="/admin/submissions" />
    </div>
    <div className="card2"><div className="bar"><h3>Recent Tests</h3><Link className="btn primary" to="/admin/tests/new"><Icon n="plus" size={16} />Create Test</Link></div>
      <div className="tblwrap"><table className="tbl"><thead><tr><th>Test Title</th><th>Duration</th><th>Marks (pass)</th><th>Questions</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {recent.map(t => <tr key={t.id}><td><b>{t.title}</b></td><td>{t.durationMinutes} min</td><td>{t.maxMarks} ({t.passingMarks})</td><td>{t.questionCount}</td>
          <td><Badge s={t.published ? 'PUBLISHED' : 'DRAFT'} /></td><td><Link className="iconlink" to={'/admin/tests/' + t.id} title="Edit test" aria-label="Edit test"><Icon n="edit" size={18} /></Link></td></tr>)}
        {!recent.length && <tr><td colSpan="6">No tests yet. Create your first test.</td></tr>}</tbody></table></div></div></>}</Page>;
}