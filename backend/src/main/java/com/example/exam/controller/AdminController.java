package com.example.exam.controller;
import com.example.exam.dto.Dtos.*;
import com.example.exam.service.ExamService;
import jakarta.validation.Valid;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/admin") @RequiredArgsConstructor
public class AdminController {
  private final ExamService svc;
  @PostMapping("/tests") public ResponseEntity<Map<String, Object>> create(@Valid @RequestBody TestReq r) { return ResponseEntity.status(HttpStatus.CREATED).body(svc.createTest(r)); }
  @GetMapping("/tests") public List<Map<String, Object>> tests() { return svc.adminTests(); }
  @GetMapping("/tests/{id}") public Map<String, Object> test(@PathVariable Long id) { return svc.adminTest(id); }
  @PutMapping("/tests/{id}") public Map<String, Object> update(@PathVariable Long id, @Valid @RequestBody TestReq r) { return svc.updateTest(id, r); }
  @DeleteMapping("/tests/{id}") public ResponseEntity<Void> delete(@PathVariable Long id) { svc.deleteTest(id); return ResponseEntity.noContent().build(); }
  @PostMapping("/tests/{id}/purge") public ResponseEntity<Void> purge(@PathVariable Long id, @RequestBody Map<String, String> b) { svc.purgeTest(id, b.get("passkey")); return ResponseEntity.noContent().build(); }
  @PostMapping("/tests/{id}/publish") public Map<String, Object> publish(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean publish) { return svc.publish(id, publish); }
  @GetMapping("/users") public List<Map<String, Object>> users() { return svc.students(); }
  @PostMapping("/users") public ResponseEntity<Map<String, Object>> addUser(@Valid @RequestBody UserReq r) { return ResponseEntity.status(HttpStatus.CREATED).body(svc.createUser(r)); }
  @PutMapping("/users/{id}") public Map<String, Object> editUser(@PathVariable Long id, @Valid @RequestBody UserReq r) { return svc.updateUser(id, r); }
  @DeleteMapping("/users/{id}") public ResponseEntity<Void> deleteUser(@PathVariable Long id) { svc.deleteUser(id); return ResponseEntity.noContent().build(); }
  @GetMapping("/retakes") public List<Map<String, Object>> retakes(@RequestParam(required = false) String status) { return svc.adminRetakes(status); }
  @PutMapping("/retakes/{id}") public Map<String, Object> decide(@PathVariable Long id, @RequestBody Map<String, Object> b) { return svc.decideRetake(id, Boolean.TRUE.equals(b.get("approve")), b.get("note") == null ? null : String.valueOf(b.get("note"))); }
  @GetMapping("/submissions") public List<Map<String, Object>> submissions(@RequestParam(required = false) String status) { return svc.adminSubmissions(status); }
  @GetMapping("/submissions/{id}") public Map<String, Object> submission(@PathVariable Long id) { return svc.adminSubmission(id); }
  @PutMapping("/submissions/{id}/evaluate") public Map<String, Object> evaluate(@PathVariable Long id, @Valid @RequestBody EvalReq r) { return svc.evaluate(id, r); }
  @PostMapping("/results/{submissionId}/publish") public Map<String, Object> publishResult(@PathVariable Long submissionId) { return svc.publishResult(submissionId); }
}