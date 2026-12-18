package com.example.exam.service;
import com.example.exam.dto.Dtos.*;
import com.example.exam.entity.*;
import com.example.exam.entity.Enums.*;
import com.example.exam.exception.ApiException;
import com.example.exam.repository.Repos.*;
import java.time.Instant;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @RequiredArgsConstructor @Transactional
public class ExamService {
  private final UserRepo users; private final TestRepo tests; private final SubmissionRepo subs; private final RetakeRepo retakes; private final PasswordEncoder enc;
  private static final long GRACE_SECONDS = 10;
  @Value("${app.delete-passkey:1407}") private String deletePasskey;

  static Map<String, Object> m(Object... kv) { Map<String, Object> r = new LinkedHashMap<>(); for (int i = 0; i < kv.length; i += 2) r.put((String) kv[i], kv[i + 1]); return r; }
  static boolean manual(Question q) { return q.getType() == QType.SHORT_ANSWER || q.getType() == QType.DESCRIPTIVE || q.getType() == QType.PICTURE; }
  static String img(String d) {
    if (d == null || d.isBlank()) return null;
    if (!d.startsWith("data:image/") || d.length() > 1_500_000) throw new ApiException(400, "Picture must be an image smaller than about 1 MB");
    return d;
  }
  static String aud(String d) {
    if (d == null || d.isBlank()) return null;
    if (!d.startsWith("data:audio/") || d.length() > 4_000_000) throw new ApiException(400, "Audio must be an audio clip smaller than about 2.5 MB");
    return d;
  }
  static String[] norm(String s) { String t = s.toLowerCase().replaceAll("[^\\p{L}\\p{N}\\s]", " ").trim(); return t.isEmpty() ? new String[0] : t.split("\\s+"); }
  /** Share of expected words typed in the right order (0 to 1). Ignores case and punctuation. */
  static double similarity(String given, String expected) {
    if (given == null || expected == null) return 0;
    String[] g = norm(given), e = norm(expected);
    if (g.length == 0 || e.length == 0) return 0;
    int[][] d = new int[g.length + 1][e.length + 1];
    for (int i = 1; i <= g.length; i++) for (int j = 1; j <= e.length; j++) d[i][j] = g[i - 1].equals(e[j - 1]) ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
    return (double) d[g.length][e.length] / Math.max(g.length, e.length);
  }
  static Set<String> setOf(String s) { return Arrays.stream(s.split("\n")).map(String::trim).filter(x -> !x.isEmpty()).collect(java.util.stream.Collectors.toSet()); }
  void applyAccess(Test t, TestReq r) {
    boolean sel = "SELECTED".equalsIgnoreCase(r.access());
    Set<User> picked = new HashSet<>();
    if (sel && r.allowedUserIds() != null) users.findAllById(r.allowedUserIds()).stream().filter(u -> u.getRole() == Role.USER).forEach(picked::add);
    if (sel && picked.isEmpty()) throw new ApiException(400, "Select at least one user for restricted access");
    t.setRestricted(sel); t.getAllowedUsers().clear(); if (sel) t.getAllowedUsers().addAll(picked);
  }
  boolean canAccess(Test t, User u) { return !t.isRestricted() || t.getAllowedUsers().stream().anyMatch(x -> x.getId().equals(u.getId())); }
  User cur(String email) { return users.findByEmailIgnoreCase(email).orElseThrow(() -> new ApiException(401, "Unknown user")); }

  // ---------- mappers ----------
  Map<String, Object> qm(Question q, boolean admin) {
    Map<String, Object> r = m("id", q.getId(), "type", q.getType(), "text", q.getText(), "marks", q.getMarks(), "description", q.getDescription(), "imageData", q.getImageData(), "topic", q.getTopic(), "section", q.getSection(), "audioData", q.getAudioData(), "playLimit", q.getPlayLimit(), "sectionMinutes", q.getSectionMinutes(), "optionImages", new ArrayList<>(q.getOptionImages()), "options", new ArrayList<>(q.getOptions()));
    if (admin) r.put("correctAnswer", q.getCorrectAnswer());
    return r;
  }
  Map<String, Object> tsum(Test t) {
    return m("id", t.getId(), "title", t.getTitle(), "description", t.getDescription(), "instructions", t.getInstructions(), "durationMinutes", t.getDurationMinutes(),
        "maxMarks", t.getMaxMarks(), "passingMarks", t.getPassingMarks(), "published", t.isPublished(), "questionCount", t.getQuestions().size(), "minSitPercent", t.getMinSitPercent(), "layout", t.getLayout());
  }
  Map<String, Object> ssum(Submission s) {
    Test t = s.getTest(); User u = s.getUser();
    return m("id", s.getId(), "testId", t.getId(), "testTitle", t.getTitle(), "userId", u.getId(), "userName", u.getName(), "userEmail", u.getEmail(), "status", s.getStatus(),
        "startedAt", s.getStartedAt(), "submittedAt", s.getSubmittedAt(), "autoScore", s.getAutoScore(), "totalScore", s.getTotalScore(),
        "maxMarks", t.getMaxMarks(), "passingMarks", t.getPassingMarks(), "durationMinutes", t.getDurationMinutes(), "description", t.getDescription(), "attempt", s.getAttempt(), "resultPublished", s.isResultPublished());
  }
  Map<String, Object> usum(Submission s) {
    Map<String, Object> r = ssum(s);
    if (!s.isResultPublished()) { r.put("autoScore", null); r.put("totalScore", null); r.put("passed", null); }
    else r.put("passed", s.getTotalScore() >= s.getTest().getPassingMarks());
    return r;
  }
  Map<String, Object> sdetail(Submission s, boolean admin) {
    Map<String, Object> r = admin ? ssum(s) : usum(s);
    r.put("previousAttempts", prev(s, admin));
    if (admin) r.put("userPhoto", s.getUser().getPhoto());
    r.put("answers", s.getAnswers().stream().sorted(Comparator.comparing((Answer a) -> a.getQuestion().getId()))
        .map(a -> m("answerId", a.getId(), "question", qm(a.getQuestion(), admin), "response", a.getResponse(), "imageData", a.getImageData(), "marks", a.getMarks(), "feedback", a.getFeedback())).toList());
    return r;
  }

  // ---------- admin: tests ----------
  public Map<String, Object> createTest(TestReq r) { Test t = new Test(); fill(t, r); return tfull(tests.save(t)); }
  public Map<String, Object> updateTest(Long id, TestReq r) {
    Test t = tests.findById(id).orElseThrow(() -> new ApiException(404, "Test not found"));
    if (subs.existsByTestId(id)) { applyAccess(t, r); return tfull(t); }
    fill(t, r); return tfull(t);
  }
  Map<String, Object> tfull(Test t) { Map<String, Object> r = tsum(t); r.put("questions", t.getQuestions().stream().map(q -> qm(q, true)).toList());
    r.put("restricted", t.isRestricted()); r.put("allowedUserIds", t.getAllowedUsers().stream().map(User::getId).toList()); return r; }
  void fill(Test t, TestReq r) {
    t.setTitle(r.title()); t.setDescription(r.description()); t.setInstructions(r.instructions()); t.setDurationMinutes(r.durationMinutes()); t.setPassingMarks(r.passingMarks()); applyAccess(t, r);
    t.setMinSitPercent(r.minSitPercent() == null ? 0 : Math.min(100, Math.max(0, r.minSitPercent())));
    t.setLayout(r.layout() != null && List.of("standard", "classic", "focus", "wide").contains(r.layout()) ? r.layout() : "standard");
    t.getQuestions().clear(); double sum = 0;
    for (QReq x : r.questions()) {
      Question q = new Question(); q.setTest(t); q.setType(x.type()); q.setText(x.text()); q.setMarks(x.marks());
      q.setDescription(x.description() == null || x.description().isBlank() ? null : x.description().trim()); q.setImageData(img(x.imageData()));
      if (x.topic() != null && x.topic().trim().length() > 100) throw new ApiException(400, "Topic must be 100 characters or fewer");
      q.setTopic(x.topic() == null || x.topic().isBlank() ? null : x.topic().trim());
      if (x.section() != null && x.section().trim().length() > 100) throw new ApiException(400, "Section name must be 100 characters or fewer");
      q.setSection(x.section() == null || x.section().isBlank() ? null : x.section().trim());
      q.setAudioData(aud(x.audioData())); q.setPlayLimit(x.playLimit() == null ? 2 : Math.max(0, x.playLimit()));
      q.setSectionMinutes(x.sectionMinutes() == null || x.sectionMinutes() <= 0 ? null : Math.min(600, x.sectionMinutes()));
      if (x.type() == QType.LISTENING) {
        if (q.getAudioData() == null || x.correctAnswer() == null || x.correctAnswer().isBlank()) throw new ApiException(400, "Listening questions need an audio clip and the text students should type");
        q.setCorrectAnswer(x.correctAnswer().trim());
      }
      if (x.type() == QType.MCQ) {
        List<String> o = x.options() == null ? List.of() : x.options().stream().map(String::trim).filter(s -> !s.isEmpty()).toList();
        if (o.size() < 2) throw new ApiException(400, "MCQ needs at least 2 options");
        if (x.correctAnswer() == null || !o.contains(x.correctAnswer().trim())) throw new ApiException(400, "MCQ correct answer must be one of the options");
        q.setOptions(new ArrayList<>(o)); q.setOptionImages(imgs(x.optionImages(), o.size())); q.setCorrectAnswer(x.correctAnswer().trim());
      } else if (x.type() == QType.MULTI_SELECT) {
        List<String> o = x.options() == null ? List.of() : x.options().stream().map(String::trim).filter(s -> !s.isEmpty()).toList();
        if (o.size() < 2 || new HashSet<>(o).size() != o.size()) throw new ApiException(400, "Multiple-answer questions need at least 2 distinct options");
        List<String> c = x.correctAnswer() == null ? List.of() : Arrays.stream(x.correctAnswer().split("\n")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        if (c.isEmpty() || !o.containsAll(c)) throw new ApiException(400, "Select at least one valid correct option");
        q.setOptions(new ArrayList<>(o)); q.setOptionImages(imgs(x.optionImages(), o.size())); q.setCorrectAnswer(String.join("\n", c));
      } else if (x.type() == QType.TRUE_FALSE) {
        String c = x.correctAnswer() == null ? "" : x.correctAnswer().trim();
        if (!c.equalsIgnoreCase("true") && !c.equalsIgnoreCase("false")) throw new ApiException(400, "True/False correct answer must be True or False");
        q.setOptions(new ArrayList<>(List.of("True", "False"))); q.setCorrectAnswer(c.equalsIgnoreCase("true") ? "True" : "False");
      }
      t.getQuestions().add(q); sum += x.marks();
    }
    if (r.passingMarks() > sum) throw new ApiException(400, "Passing marks cannot exceed total marks (" + sum + ")");
    t.setMaxMarks(sum);
  }
  public List<Map<String, Object>> adminTests() {
    return tests.findAll().stream().map(t -> { var r = tsum(t); r.put("restricted", t.isRestricted()); r.put("allowedCount", t.getAllowedUsers().size()); return r; }).toList();
  }
  public Map<String, Object> adminTest(Long id) { return tfull(tests.findById(id).orElseThrow(() -> new ApiException(404, "Test not found"))); }
  /** Permanently deletes a test with everything that references it: submissions, answers, allowed users, questions and options. Needs the admin passkey. */
  public void purgeTest(Long id, String passkey) {
    if (passkey == null || !java.security.MessageDigest.isEqual(passkey.getBytes(), deletePasskey.getBytes())) throw new ApiException(403, "Wrong passkey");
    Test t = tests.findById(id).orElseThrow(() -> new ApiException(404, "Test not found"));
    subs.deleteAll(subs.findByTestId(id));
    subs.flush();
    t.getAllowedUsers().clear();
    retakes.deleteAll(retakes.findByTestId(id));
    tests.delete(t);
  }
  // ---------- retakes ----------
  String retakeState(Long uid, Long tid) { return retakes.findFirstByUserIdAndTestIdOrderByIdDesc(uid, tid).map(RetakeRequest::getStatus).filter(x -> !x.equals("USED")).orElse(null); }
  List<Map<String, Object>> prev(Submission s, boolean admin) {
    return subs.findByUserIdAndTestIdOrderByIdAsc(s.getUser().getId(), s.getTest().getId()).stream().filter(x -> x.getId() < s.getId()).map(x -> admin ? ssum(x) : usum(x)).toList();
  }
  public Map<String, Object> requestRetake(String email, Long testId, String reason) {
    User u = cur(email);
    Test t = tests.findById(testId).filter(Test::isPublished).orElseThrow(() -> new ApiException(404, "Test not found"));
    Submission last = subs.findFirstByUserIdAndTestIdOrderByIdDesc(u.getId(), testId).orElseThrow(() -> new ApiException(409, "You have not attempted this test yet"));
    expire(last);
    if (last.getStatus() == Status.IN_PROGRESS) throw new ApiException(409, "Finish your current attempt first");
    String st = retakeState(u.getId(), testId);
    if ("PENDING".equals(st)) throw new ApiException(409, "A retake request is already waiting for approval");
    if ("APPROVED".equals(st)) throw new ApiException(409, "Your retake is already approved. Start the test again");
    RetakeRequest r = new RetakeRequest(); r.setUser(u); r.setTest(t); r.setStatus("PENDING"); r.setRequestedAt(Instant.now());
    String why = reason == null ? "" : reason.trim(); r.setReason(why.isEmpty() ? null : why.substring(0, Math.min(500, why.length())));
    retakes.save(r);
    return m("id", r.getId(), "status", r.getStatus());
  }
  public List<Map<String, Object>> adminRetakes(String status) {
    return retakes.findAll().stream().filter(r -> status == null || status.isBlank() || status.equalsIgnoreCase(r.getStatus())).sorted(Comparator.comparing(RetakeRequest::getRequestedAt).reversed()).map(r -> {
      List<Submission> all = subs.findByUserIdAndTestIdOrderByIdAsc(r.getUser().getId(), r.getTest().getId()); Submission last = all.isEmpty() ? null : all.get(all.size() - 1);
      return m("id", r.getId(), "userName", r.getUser().getName(), "userEmail", r.getUser().getEmail(), "testTitle", r.getTest().getTitle(), "reason", r.getReason(), "status", r.getStatus(), "requestedAt", r.getRequestedAt(),
          "decidedAt", r.getDecidedAt(), "note", r.getAdminNote(), "attempts", all.size(), "lastScore", last == null ? null : last.getTotalScore(), "maxMarks", r.getTest().getMaxMarks()); }).toList();
  }
  public Map<String, Object> decideRetake(Long id, boolean approve, String note) {
    RetakeRequest r = retakes.findById(id).orElseThrow(() -> new ApiException(404, "Request not found"));
    if (!"PENDING".equals(r.getStatus())) throw new ApiException(409, "This request has already been decided");
    r.setStatus(approve ? "APPROVED" : "DENIED"); r.setDecidedAt(Instant.now()); r.setAdminNote(note == null || note.isBlank() ? null : note.trim());
    return m("id", r.getId(), "status", r.getStatus());
  }
  public void deleteTest(Long id) {
    if (!tests.existsById(id)) throw new ApiException(404, "Test not found");
    if (subs.existsByTestId(id)) throw new ApiException(409, "Test has submissions and cannot be deleted; unpublish it instead");
    tests.deleteById(id);
  }
  public Map<String, Object> publish(Long id, boolean publish) {
    Test t = tests.findById(id).orElseThrow(() -> new ApiException(404, "Test not found"));
    if (publish && t.getQuestions().isEmpty()) throw new ApiException(400, "Cannot publish a test without questions");
    t.setPublished(publish); return tsum(t);
  }
  public List<Map<String, Object>> students() { return users.findByRole(Role.USER).stream().<Map<String, Object>>map(u -> m("id", u.getId(), "name", u.getName(), "email", u.getEmail())).toList(); }

  // ---------- admin: user management ----------
  Map<String, Object> um(User u) { return m("id", u.getId(), "name", u.getName(), "email", u.getEmail()); }
  User student(Long id) { return users.findById(id).filter(x -> x.getRole() == Role.USER).orElseThrow(() -> new ApiException(404, "User not found")); }
  public Map<String, Object> createUser(UserReq r) {
    String e = r.email().trim().toLowerCase();
    if (users.existsByEmail(e)) throw new ApiException(409, "Email already registered");
    if (r.password() == null || r.password().length() < 6) throw new ApiException(400, "Password must be at least 6 characters");
    User u = new User(); u.setName(r.name().trim()); u.setEmail(e); u.setPassword(enc.encode(r.password())); u.setRole(Role.USER);
    return um(users.save(u));
  }
  public Map<String, Object> updateUser(Long id, UserReq r) {
    User u = student(id); String e = r.email().trim().toLowerCase();
    if (!e.equals(u.getEmail()) && users.existsByEmail(e)) throw new ApiException(409, "Email already registered");
    u.setName(r.name().trim()); u.setEmail(e);
    if (r.password() != null && !r.password().isBlank()) {
      if (r.password().length() < 6) throw new ApiException(400, "Password must be at least 6 characters");
      u.setPassword(enc.encode(r.password()));
    }
    return um(u);
  }
  public void deleteUser(Long id) {
    User u = student(id);
    tests.findAll().forEach(t -> t.getAllowedUsers().removeIf(x -> x.getId().equals(id)));
    subs.deleteAll(subs.findByUserIdOrderByStartedAtDesc(id));
    retakes.deleteAll(retakes.findByUserId(id));
    users.delete(u);
  }

  // ---------- admin: submissions ----------
  public List<Map<String, Object>> adminSubmissions(String status) {
    subs.findAll().forEach(this::expire);
    return subs.findAll().stream().filter(s -> status == null || s.getStatus().name().equalsIgnoreCase(status))
        .sorted(Comparator.comparing(Submission::getStartedAt).reversed()).map(this::ssum).toList();
  }
  Submission sub(Long id) { return subs.findById(id).orElseThrow(() -> new ApiException(404, "Submission not found")); }
  public Map<String, Object> adminSubmission(Long id) { return sdetail(sub(id), true); }
  public Map<String, Object> evaluate(Long id, EvalReq r) {
    Submission s = sub(id);
    if (s.getStatus() == Status.IN_PROGRESS) throw new ApiException(409, "Submission is still in progress");
    if (s.isResultPublished()) throw new ApiException(409, "Result already published");
    for (EvalItem i : r.answers()) {
      Answer a = s.getAnswers().stream().filter(x -> x.getId().equals(i.answerId())).findFirst().orElseThrow(() -> new ApiException(400, "Answer " + i.answerId() + " not in this submission"));
      if (!manual(a.getQuestion())) throw new ApiException(400, "Question " + a.getQuestion().getId() + " is auto-evaluated");
      if (i.marks() > a.getQuestion().getMarks()) throw new ApiException(400, "Marks exceed the maximum (" + a.getQuestion().getMarks() + ") for question " + a.getQuestion().getId());
      a.setMarks(i.marks()); a.setFeedback(i.feedback());
    }
    recompute(s); return sdetail(s, true);
  }
  void recompute(Submission s) {
    s.setTotalScore(s.getAnswers().stream().mapToDouble(a -> a.getMarks() == null ? 0 : a.getMarks()).sum());
    boolean pending = s.getAnswers().stream().anyMatch(a -> manual(a.getQuestion()) && a.getMarks() == null);
    s.setStatus(pending ? Status.PENDING_EVALUATION : Status.EVALUATED);
  }
  public Map<String, Object> publishResult(Long id) {
    Submission s = sub(id);
    if (s.getStatus() != Status.EVALUATED) throw new ApiException(409, "Evaluate all answers before publishing the result");
    s.setResultPublished(true); return ssum(s);
  }

  // ---------- user: tests & attempts ----------
  public List<Map<String, Object>> userTests(String email) {
    User u = cur(email);
    return tests.findByPublishedTrue().stream().filter(t -> canAccess(t, u)).map(t -> { var r = tsum(t); r.put("attemptStatus", subs.findFirstByUserIdAndTestIdOrderByIdDesc(u.getId(), t.getId()).map(s -> { expire(s); return s.getStatus(); }).orElse(null)); r.put("retakeStatus", retakeState(u.getId(), t.getId())); return r; }).toList();
  }
  public Map<String, Object> userTest(String email, Long id) {
    Test t = tests.findById(id).filter(Test::isPublished).orElseThrow(() -> new ApiException(404, "Test not found"));
    User u = cur(email); if (!canAccess(t, u)) throw new ApiException(404, "Test not found");
    var r = tsum(t); r.put("attemptStatus", subs.findFirstByUserIdAndTestIdOrderByIdDesc(u.getId(), id).map(Submission::getStatus).orElse(null)); r.put("retakeStatus", retakeState(u.getId(), id)); return r;
  }
  public Map<String, Object> start(String email, Long testId) {
    User u = cur(email);
    Test t = tests.findById(testId).filter(Test::isPublished).orElseThrow(() -> new ApiException(404, "Test not found"));
    Submission s = subs.findFirstByUserIdAndTestIdOrderByIdDesc(u.getId(), testId).orElse(null);
    if (s == null) { if (!canAccess(t, u)) throw new ApiException(404, "Test not found"); s = new Submission(); s.setUser(u); s.setTest(t); s.setStartedAt(Instant.now()); s.setStatus(Status.IN_PROGRESS); subs.save(s); }
    else {
      expire(s);
      if (s.getStatus() != Status.IN_PROGRESS) {
        RetakeRequest ok = retakes.findFirstByUserIdAndTestIdAndStatusOrderByIdDesc(u.getId(), testId, "APPROVED").orElseThrow(() -> new ApiException(409, "You have already attempted this test. Request a retake from your dashboard."));
        if (!canAccess(t, u)) throw new ApiException(404, "Test not found");
        ok.setStatus("USED");
        Submission n = new Submission(); n.setUser(u); n.setTest(t); n.setAttempt(s.getAttempt() + 1); n.setStartedAt(Instant.now()); n.setStatus(Status.IN_PROGRESS); subs.save(n); s = n;
      }
    }
    return attempt(s);
  }
  Map<String, Object> attempt(Submission s) {
    Map<String, String> saved = new HashMap<>(), imgs = new HashMap<>();
    s.getAnswers().forEach(a -> { saved.put(String.valueOf(a.getQuestion().getId()), a.getResponse()); if (a.getImageData() != null) imgs.put(String.valueOf(a.getQuestion().getId()), a.getImageData()); });
    return m("submissionId", s.getId(), "endsAt", deadline(s), "student", m("name", s.getUser().getName(), "photo", s.getUser().getPhoto()), "minSubmitAt", minSubmit(s), "serverTime", Instant.now(), "test", tsum(s.getTest()),
        "questions", s.getTest().getQuestions().stream().map(q -> qm(q, false)).toList(), "savedAnswers", saved, "savedImages", imgs);
  }
  Instant minSubmit(Submission s) { return s.getStartedAt().plusSeconds(s.getTest().getDurationMinutes() * 60L * s.getTest().getMinSitPercent() / 100); }
  static List<String> imgs(List<String> in, int n) {
    List<String> out = new ArrayList<>();
    for (int i = 0; i < n; i++) { String d = in != null && i < in.size() ? in.get(i) : null; out.add(d == null || d.isBlank() ? "" : img(d)); }
    return out;
  }
  Instant deadline(Submission s) { return s.getStartedAt().plusSeconds(s.getTest().getDurationMinutes() * 60L); }
  Submission owned(String email, Long id) {
    Submission s = sub(id);
    if (!s.getUser().getEmail().equals(email)) throw new ApiException(404, "Submission not found");
    return s;
  }
  /** Server-side expiry: auto-submits once the deadline (+ small grace) has passed. */
  void expire(Submission s) {
    if (s.getStatus() == Status.IN_PROGRESS && Instant.now().isAfter(deadline(s).plusSeconds(GRACE_SECONDS))) finalizeSub(s, deadline(s));
  }
  public void saveAnswers(String email, Long id, List<AnswerReq> reqs) {
    Submission s = owned(email, id); expire(s);
    if (s.getStatus() != Status.IN_PROGRESS) throw new ApiException(409, "Test time is over or already submitted");
    for (AnswerReq r : reqs) {
      Question q = s.getTest().getQuestions().stream().filter(x -> x.getId().equals(r.questionId())).findFirst().orElseThrow(() -> new ApiException(400, "Invalid question " + r.questionId()));
      Answer a = s.getAnswers().stream().filter(x -> x.getQuestion().getId().equals(q.getId())).findFirst().orElse(null);
      if (a == null) { a = new Answer(); a.setSubmission(s); a.setQuestion(q); s.getAnswers().add(a); }
      a.setResponse(r.response()); if (q.getType() == QType.PICTURE) a.setImageData(img(r.imageData()));
    }
  }
  public Map<String, Object> submit(String email, Long id) {
    Submission s = owned(email, id); expire(s);
    if (s.getStatus() != Status.IN_PROGRESS) throw new ApiException(409, "Test already submitted");
    if (Instant.now().plusSeconds(3).isBefore(minSubmit(s))) throw new ApiException(409, "You can submit only after " + s.getTest().getMinSitPercent() + "% of the test time. About " + (java.time.Duration.between(Instant.now(), minSubmit(s)).toMinutes() + 1) + " minute(s) left.");
    Instant now = Instant.now(), dl = deadline(s);
    finalizeSub(s, now.isAfter(dl) ? dl : now);
    return m("submissionId", s.getId(), "status", s.getStatus(), "submittedAt", s.getSubmittedAt(), "message", "Test submitted successfully");
  }
  void finalizeSub(Submission s, Instant at) {
    double auto = 0; boolean hasManual = false;
    for (Question q : s.getTest().getQuestions()) {
      Answer a = s.getAnswers().stream().filter(x -> x.getQuestion().getId().equals(q.getId())).findFirst().orElse(null);
      if (a == null) { a = new Answer(); a.setSubmission(s); a.setQuestion(q); s.getAnswers().add(a); }
      if (manual(q)) { hasManual = true; a.setMarks(null); }
      else {
        boolean ok = a.getResponse() != null && q.getCorrectAnswer() != null && (q.getType() == QType.MULTI_SELECT ? setOf(a.getResponse()).equals(setOf(q.getCorrectAnswer())) : a.getResponse().trim().equalsIgnoreCase(q.getCorrectAnswer().trim()));
        a.setMarks(q.getType() == QType.LISTENING ? Math.round(similarity(a.getResponse(), q.getCorrectAnswer()) * q.getMarks() * 2) / 2.0 : (ok ? q.getMarks() : 0.0)); auto += a.getMarks();
      }
    }
    s.setAutoScore(auto); s.setTotalScore(auto); s.setSubmittedAt(at);
    s.setStatus(hasManual ? Status.PENDING_EVALUATION : Status.EVALUATED);
  }
  public List<Map<String, Object>> userSubmissions(String email) { return subs.findByUserIdOrderByStartedAtDesc(cur(email).getId()).stream().peek(this::expire).map(this::usum).toList(); }
  public List<Map<String, Object>> userResults(String email) { return subs.findByUserIdOrderByStartedAtDesc(cur(email).getId()).stream().filter(Submission::isResultPublished).map(this::usum).toList(); }
  public Map<String, Object> userResult(String email, Long id) {
    Submission s = owned(email, id);
    if (!s.isResultPublished()) throw new ApiException(403, "Result not published yet");
    return sdetail(s, false);
  }
}