import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { readImage } from '../../utils/image';
import { Icon } from '../../components/UI';
function Listen({ src, limit, n, onPlay }) {
  const ref = useRef(), left = limit > 0 ? limit - n : null;
  return <div className="row"><audio ref={ref} src={src} preload="auto" controls={!limit} onPlay={() => { if (ref.current.currentTime < 0.3) onPlay(); }} />
    {limit > 0 && <><button type="button" className="btn" disabled={left <= 0} onClick={() => ref.current.play()}>{n ? 'Play again' : 'Play audio'}</button><small>{left} {left === 1 ? 'play' : 'plays'} left</small></>}</div>;
}
const buildSecs = qs => { const out = []; qs.forEach((q, i) => { const n = q.section || '', last = out[out.length - 1]; if (last && last.name === n) last.idx.push(i); else out.push({ name: n, minutes: q.sectionMinutes || 0, idx: [i] }); }); return out; };
export default function Take() {
  const { testId } = useParams();
  const [att, setAtt] = useState(null), [err, setErr] = useState(''), [ans, setAns] = useState({}), [i, setI] = useState(0), [left, setLeft] = useState(null), [done, setDone] = useState(false), [sub, setSub] = useState(false), [imgs, setImgs] = useState({}), [plays, setPlays] = useState({}), [flags, setFlags] = useState({}), [sideW, setSideW] = useState(() => Number(localStorage.getItem('exam.sideW')) || 300), [photoSize, setPhotoSize] = useState(() => Number(localStorage.getItem('exam.photo')) || 56), [dragging, setDragging] = useState(false);
  const offset = useRef(0), busy = useRef(false), ansRef = useRef({}), imgRef = useRef({}), examRef = useRef(); ansRef.current = ans; imgRef.current = imgs;
  useEffect(() => { api(`/tests/${testId}/start`, 'POST').then(a => { offset.current = new Date(a.serverTime) - Date.now(); setAtt(a); setAns(a.savedAnswers || {}); setImgs(a.savedImages || {}); }).catch(e => setErr(e.message)); }, [testId]);
  const submit = useCallback(async () => {
    if (busy.current) return; busy.current = true; setSub(true);
    try {
      await api(`/submissions/${att.submissionId}/answers`, 'POST', [...new Set([...Object.keys(ansRef.current), ...Object.keys(imgRef.current)])].map(q => ({ questionId: +q, response: ansRef.current[q] || '', imageData: imgRef.current[q] || null })));
      await api(`/submissions/${att.submissionId}/submit`, 'POST'); setDone(true);
    } catch (e) { setErr(e.message); busy.current = false; setSub(false); }
  }, [att]);
  useEffect(() => {
    if (!att) return;
    const tick = () => { const s = Math.max(0, Math.round((new Date(att.endsAt) - (Date.now() + offset.current)) / 1000)); setLeft(s); if (s === 0) submit(); };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [att, submit]);
  const pk = `prog:${testId}:${JSON.parse(localStorage.getItem('auth') || 'null')?.email}`;
  const [prog, setProg] = useState(() => { try { return JSON.parse(localStorage.getItem(pk)) || { cur: 0, started: {} }; } catch { return { cur: 0, started: {} }; } });
  useEffect(() => { try { localStorage.setItem(pk, JSON.stringify(prog)); } catch { /* ignore */ } }, [prog, pk]);
  useEffect(() => {
    if (!att) return; const secs = buildSecs(att.questions); if (!secs.some(s => s.minutes > 0)) return;
    setProg(p => { const b = p.sub === att.submissionId ? p : { cur: 0, started: {}, sub: att.submissionId }; return b.started[b.cur] ? b : { ...b, started: { ...b.started, [b.cur]: Date.now() } }; });
  }, [att, prog.cur]);
  useEffect(() => {
    if (!att) return; const secs = buildSecs(att.questions); if (!secs.some(s => s.minutes > 0)) return;
    const s = secs[Math.min(prog.cur, secs.length - 1)]; setI(x => (s.idx.includes(x) ? x : s.idx[0]));
  }, [att, prog.cur]);
  useEffect(() => {
    if (!att || done) return; const secs = buildSecs(att.questions), s = secs[Math.min(prog.cur, secs.length - 1)];
    if (!s || !s.minutes || !prog.started[prog.cur] || Date.now() - prog.started[prog.cur] < s.minutes * 60000) return;
    if (prog.cur >= secs.length - 1) { if (!prog.ended) setProg(p => ({ ...p, ended: true })); } else setProg(p => ({ ...p, cur: p.cur + 1 }));
  }, [left, att, done, prog]);
  useEffect(() => { try { localStorage.setItem('exam.sideW', String(sideW)); localStorage.setItem('exam.photo', String(photoSize)); } catch { /* ignore */ } }, [sideW, photoSize]);
  const save = (qid, val) => api(`/submissions/${att.submissionId}/answers`, 'POST', [{ questionId: qid, response: val }]).catch(e => setErr(e.message));
  const sendPic = (qid, d) => api(`/submissions/${att.submissionId}/answers`, 'POST', [{ questionId: qid, response: '', imageData: d }]).catch(e => setErr(e.message));
  const pick = async (qid, file) => { if (!file) return; try { const d = await readImage(file); setImgs(p => ({ ...p, [qid]: d })); sendPic(qid, d); } catch (z) { setErr(z.message); } };
  const dropPic = qid => { setImgs(p => { const n = { ...p }; delete n[qid]; return n; }); sendPic(qid, null); };
  if (done) return <div className="auth"><h2>Test submitted</h2><p>Your answers were recorded. Results are visible after the admin publishes them.</p><Link className="btn" to="/my">My submissions</Link></div>;
  if (!att) return <div className="auth">{err ? <><div className="msg err">{err}</div><Link to="/tests">Back to tests</Link></> : <p>Starting test…</p>}</div>;
  const qs = att.questions, q = qs[i], has = x => (ans[x.id] || '').trim() !== '' || !!imgs[x.id], unanswered = qs.filter(x => !has(x)).length, marked = qs.filter(x => flags[x.id]).length;
  const setText = v => setAns({ ...ans, [q.id]: v });
  const hms = s => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
  const kind = { MCQ: 'MCQ', MULTI_SELECT: 'MULTIPLE ANSWER', TRUE_FALSE: 'TRUE OR FALSE', SHORT_ANSWER: 'SHORT ANSWER', DESCRIPTIVE: 'DESCRIPTIVE', PICTURE: 'PICTURE', LISTENING: 'LISTENING' }[q.type];
  const letter = k => String.fromCharCode(65 + k);
  const secs = buildSecs(qs), timed = secs.some(x => x.minutes > 0), si = timed ? Math.min(prog.cur, secs.length - 1) : 0, cs = secs[si], ended = timed && !!prog.ended;
  const secLeft = timed && cs.minutes > 0 && prog.started[si] ? Math.max(0, cs.minutes * 60 - Math.floor((Date.now() - prog.started[si]) / 1000)) : null;
  const canOpen = j => !timed || cs.idx.includes(j);
  const minLeft = Math.max(0, Math.ceil((new Date(att.minSubmitAt) - (Date.now() + offset.current)) / 1000));
  const finishSection = () => { if (!window.confirm(`Finish ${cs.name || 'this section'}? You cannot return to it.`)) return; if (si >= secs.length - 1) setProg(p => ({ ...p, ended: true })); else setProg(p => ({ ...p, cur: p.cur + 1 })); };
  const cls = (x, j) => 'qn' + (j === i ? ' cur' : flags[x.id] ? ' mark' : has(x) ? ' ans' : '');
  const confirmSubmit = () => window.confirm(`Are you sure you want to submit the test?${unanswered ? `\n\n${unanswered} question(s) are still unanswered.` : ''}${marked ? `\n${marked} question(s) are marked for review.` : ''}`) && submit();
  const L = ['standard', 'classic', 'focus', 'wide'].includes(att.test.layout) ? att.test.layout : 'standard', title = att.test.title;
  const timerEl = c => <div className={c + (left < 60 ? ' low' : '')} title="Time left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg><span>{hms(left ?? 0)}</span></div>;
  const candEl = <div className="cand"><div className="cname"><b>{att.student?.name}</b><small className="muted">Candidate</small></div>
        <div className="pwrap" style={{ width: photoSize, height: photoSize }}>{att.student?.photo ? <img className="photo-sq" src={att.student.photo} alt="" /> : <div className="photo-sq ph"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" /></svg></div>}
          <span className="phandle" title="Drag up or down to resize the photo"
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.y = e.clientY; e.currentTarget.dataset.s = photoSize; }}
            onPointerMove={e => { const el = e.currentTarget; if (el.dataset.y) setPhotoSize(Math.max(40, Math.min(140, Math.round(+el.dataset.s + (e.clientY - +el.dataset.y))))); }}
            onPointerUp={e => { delete e.currentTarget.dataset.y; }} /></div></div>;
  const secEl = timed && <div className="secbox"><b>{cs.name || 'Section'}</b>{secLeft !== null ? <span className={'sectime' + (secLeft < 60 ? ' low' : '')}>{hms(secLeft)}</span> : <small className="muted">No limit for this section</small>}
        {!ended && <button type="button" className="btn sm" onClick={finishSection}>{si >= secs.length - 1 ? 'Finish last section' : 'Finish section'}</button>}
        <small className="muted">Sections are timed. You cannot return to a finished section.</small></div>;
  const gridEl = <><h4 className="qcount">{qs.length} Questions</h4>
      <div className="prog" aria-hidden="true"><span style={{ width: `${Math.round(((qs.length - unanswered) / qs.length) * 100)}%` }} /></div>
      <div className="legend"><span><i className="dot ans" />Answered ({qs.length - unanswered})</span><span><i className="dot cur" />Current ({i + 1})</span><span><i className="dot" />Not answered ({unanswered})</span>{marked > 0 && <span><i className="dot mark" />Marked ({marked})</span>}</div>
      <div className="qgrid">{qs.map((x, j) => <button type="button" key={x.id} className={cls(x, j) + (canOpen(j) ? '' : ' locked')} disabled={!canOpen(j)} onClick={() => setI(j)}>{j + 1}</button>)}</div></>;
  const splitterEl = <div className={'splitter' + (dragging ? ' on' : '')} role="separator" aria-orientation="vertical" title="Drag to resize the panels. Double-click to reset."
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); }}
      onPointerMove={e => { if (dragging) setSideW(Math.max(220, Math.min(520, Math.round(e.clientX - examRef.current.getBoundingClientRect().left - (parseFloat(getComputedStyle(examRef.current).paddingLeft) || 0) - 5)))); }}
      onPointerUp={() => setDragging(false)} onDoubleClick={() => setSideW(300)} />;
  const optsEl = <fieldset disabled={ended}>
      {(q.type === 'MCQ' || q.type === 'TRUE_FALSE') && q.options.map((o, k) => <label className={'optx' + (ans[q.id] === o ? ' on' : '')} key={o}><input type="radio" name={'q' + q.id} checked={ans[q.id] === o} onChange={() => { setText(o); save(q.id, o); }} /><b>{letter(k)}.</b><span>{o}</span>{q.optionImages && q.optionImages[k] && <img src={q.optionImages[k]} alt="" className="qimg optimg" />}</label>)}
      {q.type === 'MULTI_SELECT' && <>{q.options.map((o, k) => { const sel = (ans[q.id] || '').split('\n').filter(Boolean), on = sel.includes(o);
        return <label className={'optx' + (on ? ' on' : '')} key={o}><input type="checkbox" checked={on} onChange={() => { const n = (on ? sel.filter(x => x !== o) : [...sel, o]).join('\n'); setText(n); save(q.id, n); }} /><b>{letter(k)}.</b><span>{o}</span>{q.optionImages && q.optionImages[k] && <img src={q.optionImages[k]} alt="" className="qimg optimg" />}</label>; })}<small className="muted">Select all that apply</small></>}
      {q.type === 'LISTENING' && <><Listen src={q.audioData} limit={q.playLimit} n={plays[q.id] || 0} onPlay={() => setPlays(p => ({ ...p, [q.id]: (p[q.id] || 0) + 1 }))} />
        <textarea rows="4" placeholder="Type what you hear" value={ans[q.id] || ''} onChange={e => setText(e.target.value)} onBlur={() => save(q.id, ans[q.id] || '')} /></>}
      {q.type === 'PICTURE' && <div className="row"><label className="btn">{imgs[q.id] ? 'Change picture' : 'Upload your picture'}<input type="file" accept="image/*" hidden onChange={e => { pick(q.id, e.target.files[0]); e.target.value = ''; }} /></label>
        {imgs[q.id] && <><img src={imgs[q.id]} alt="Your answer" className="qimg sm" /><button type="button" className="btn sm danger" onClick={() => dropPic(q.id)}>Remove</button></>}</div>}
      {q.type === 'SHORT_ANSWER' && <input value={ans[q.id] || ''} onChange={e => setText(e.target.value)} onBlur={() => save(q.id, ans[q.id] || '')} />}
      {q.type === 'DESCRIPTIVE' && <textarea rows="8" value={ans[q.id] || ''} onChange={e => setText(e.target.value)} onBlur={() => save(q.id, ans[q.id] || '')} />}
      </fieldset>;
  const body = withTimer => <>
    {err && <div className="msg err">{err} <Link to="/my">My submissions</Link></div>}
    <div className="qhead"><div>{q.section && <span className="sectag">{q.section} </span>}<b>Question {i + 1} of {qs.length}</b><span className="kind">{kind}</span><small className="muted">{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</small></div>
      <div className="qhr">{withTimer && timerEl('qtimer')}<label className="markrev"><input type="checkbox" checked={!!flags[q.id]} onChange={() => setFlags(p => ({ ...p, [q.id]: !p[q.id] }))} />Mark for review</label></div></div>
    <p className="qtext">{q.text}</p>{q.description && <p className="desc">{q.description}</p>}{q.imageData && <img src={q.imageData} alt="" className="qimg" />}
    {ended && <div className="msg err">Time for the last section is over. Your answers are locked.</div>}{optsEl}
    <div className="qnav"><button type="button" className="btn" disabled={!canOpen(i - 1) || i === 0} onClick={() => setI(i - 1)}>Previous</button><button type="button" className="btn" disabled={!canOpen(i + 1) || i === qs.length - 1} onClick={() => setI(i + 1)}>Next</button><span className="grow" />{att.test.minSitPercent > 0 && minLeft > 0 && <small className="muted">You can submit after {att.test.minSitPercent}% of the test time.</small>}<button type="button" className="btn primary" disabled={sub || minLeft > 0} onClick={confirmSubmit}>{sub ? 'Submitting...' : minLeft > 0 ? 'Submit in ' + hms(minLeft) : 'Submit assessment'}</button></div>
  </>;
  const sqCls = (x, j) => 'sq' + (j === i ? ' cur' : flags[x.id] ? ' mark' : has(x) ? ' ans' : '') + (canOpen(j) ? '' : ' locked');
  const lines = (att.test.instructions || '').split('\n').map(x => x.trim()).filter(Boolean);
  const toggleTheme = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('theme', n); } catch { /* ignore */ } };
  if (L === 'standard') return <div className="std">
    <div className="stdbar"><div className="stdbrand"><Icon n="cap" size={32} /><b>ExamPortal</b><span className="vr" /><span>Online Test</span></div>
      <div className="stdright"><button type="button" className="stdtheme" onClick={toggleTheme} aria-label="Switch theme"><Icon n="moon" size={18} /></button><span className="vr" />
        <span className="stduser">{att.student?.photo ? <img className="avatar img" src={att.student.photo} alt="" /> : <span className="avatar">{(att.student?.name || '?')[0].toUpperCase()}</span>}{att.student?.name}</span></div></div>
    <div className="stdgrid">
      <section className="stdmain">
        <div className="stdhead"><div><h2>{title}</h2><div className="stdmeta"><span><Icon n="file" size={18} />Total Questions: {qs.length}</span><span><Icon n="layers" size={18} />Total Marks: {att.test.maxMarks}</span><span><Icon n="clock" size={18} />Duration: {att.test.durationMinutes} Minutes</span></div></div>
          <div className={'stdtimer' + (left < 300 ? ' low' : '')}><small><Icon n="clock" size={16} />Time Left</small><b>{hms(left ?? 0)}</b></div></div>
        <div className="stdq"><div className="stdqh"><b>Question {i + 1} of {qs.length}</b><span className="tag">Marks: {q.marks}</span></div>
          <div className="stdqb">{err && <div className="msg err">{err} <Link to="/my">My submissions</Link></div>}{q.section && <span className="sectag">{q.section}</span>}
            <p className="qtext">{q.text}</p>{q.description && <p className="desc">{q.description}</p>}{q.imageData && <img src={q.imageData} alt="" className="qimg" />}
            {ended && <div className="msg err">Time for the last section is over. Your answers are locked.</div>}{optsEl}</div></div>
        <div className="stdfoot"><button type="button" className="btn outline" disabled={!canOpen(i - 1) || i === 0} onClick={() => setI(i - 1)}><Icon n="left" size={16} />Previous</button><span className="grow" />
          <label className="markrev"><input type="checkbox" checked={!!flags[q.id]} onChange={() => setFlags(p => ({ ...p, [q.id]: !p[q.id] }))} />Mark for Review</label>
          <button type="button" className="btn primary" disabled={!canOpen(i + 1) || i === qs.length - 1} onClick={() => setI(i + 1)}>Next<Icon n="right" size={16} /></button></div>
      </section>
      <aside className="stdside">
        <div className="pal"><h3>Question Palette</h3><div className="legend2"><span><i className="sq cur" />Current</span><span><i className="sq ans" />Answered</span><span><i className="sq" />Not Answered</span><span><i className="sq mark" />Marked</span></div>
          {secEl}<div className="sqgrid">{qs.map((x, j) => <button type="button" key={x.id} className={sqCls(x, j)} disabled={!canOpen(j)} onClick={() => setI(j)}>{j + 1}</button>)}</div></div>
        <button type="button" className="stdsubmit" disabled={sub || minLeft > 0} onClick={confirmSubmit}><Icon n="send" size={20} />{sub ? 'Submitting...' : minLeft > 0 ? 'Submit in ' + hms(minLeft) : 'Submit Test'}</button>
        {att.test.minSitPercent > 0 && minLeft > 0 && <small className="muted">You can submit after {att.test.minSitPercent}% of the test time.</small>}
        <div className="inst"><h3><Icon n="info" size={20} />Instructions</h3><ul>{(lines.length ? lines : ['Read each question carefully.', 'Answer all the questions.', 'You can save your answer and navigate between questions.', 'The test will be auto-submitted when the time ends.']).map((t, k) => <li key={k}>{t}</li>)}</ul></div>
      </aside></div></div>;
  if (L === 'wide') return <div className="widewrap"><div className="examtop wide3"><h2 className="etitle">{title}</h2>{timerEl('btimer')}{candEl}</div><div className="strip">{secEl}{gridEl}</div><section className="main">{body(false)}</section></div>;
  if (L === 'focus') return <><div className="examtop"><h2 className="etitle">{title}</h2>{candEl}</div><div className="exam" ref={examRef} style={{ '--side': sideW + 'px' }}><aside className="side">{secEl}{gridEl}</aside>{splitterEl}<section className="main">{body(true)}</section></div></>;
  return <div className="exam" ref={examRef} style={{ '--side': sideW + 'px' }}><aside className="side"><h3 className="etitle">{title}</h3>{timerEl('etimer')}{secEl}{gridEl}</aside>{splitterEl}<section className="main"><div className="candrow">{candEl}</div>{body(false)}</section></div>;
}