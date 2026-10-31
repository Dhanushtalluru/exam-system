package com.example.exam.controller;
import com.example.exam.dto.Dtos.*;
import com.example.exam.entity.User;
import com.example.exam.entity.Enums.Role;
import com.example.exam.exception.ApiException;
import com.example.exam.repository.Repos.UserRepo;
import com.example.exam.security.JwtUtil;
import jakarta.validation.Valid;
import java.security.Principal;
import lombok.extern.slf4j.Slf4j;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
@Slf4j @RestController @RequestMapping("/api/auth") @RequiredArgsConstructor
public class AuthController {
  private final UserRepo users; private final PasswordEncoder enc; private final JwtUtil jwt;
  @PostMapping("/register")
  public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterReq r) {
    String email = r.email().trim().toLowerCase();
    if (users.existsByEmail(email)) throw new ApiException(409, "Email already registered");
    User u = new User(); u.setName(r.name().trim()); u.setEmail(email); u.setPassword(enc.encode(r.password())); u.setRole(Role.USER);
    users.save(u);
    return ResponseEntity.status(HttpStatus.CREATED).body(auth(u));
  }
  @PostMapping("/login")
  public Map<String, Object> login(@Valid @RequestBody LoginReq r) {
    String email = r.email().trim();
    User u = users.findByEmailIgnoreCase(email).orElse(null);
    if (u == null) { log.warn("Login failed: no account for {}", email); throw new ApiException(401, "Invalid email or password"); }
    String stored = u.getPassword() == null ? "" : u.getPassword();
    boolean hashed = stored.startsWith("$2");
    boolean ok = hashed ? enc.matches(r.password(), stored) : (!stored.isEmpty() && stored.equals(r.password()));
    if (!ok) { log.warn("Login failed: wrong password for {}", email); throw new ApiException(401, "Invalid email or password"); }
    if (!hashed) { u.setPassword(enc.encode(r.password())); users.save(u); }
    return auth(u);
  }
  private Map<String, Object> auth(User u) {
    Map<String, Object> r = new java.util.LinkedHashMap<>(profile(u)); r.put("token", jwt.generate(u.getEmail(), u.getRole().name())); return r;
  }
  private User cur(Principal p) {
    if (p == null) throw new ApiException(401, "Not authenticated");
    return users.findByEmailIgnoreCase(p.getName()).orElseThrow(() -> new ApiException(401, "Unknown user"));
  }
  private Map<String, Object> profile(User u) {
    Map<String, Object> r = new java.util.LinkedHashMap<>(); r.put("name", u.getName()); r.put("email", u.getEmail()); r.put("role", u.getRole().name()); r.put("photo", u.getPhoto()); return r;
  }
  @GetMapping("/me") public Map<String, Object> me(Principal p) { return profile(cur(p)); }
  @PutMapping("/me") public Map<String, Object> updateMe(Principal p, @RequestBody Map<String, String> b) {
    User u = cur(p); String n = b.get("name"), pw = b.get("password");
    if (n == null || n.isBlank()) throw new ApiException(400, "Name is required");
    if (pw != null && !pw.isBlank() && pw.length() < 6) throw new ApiException(400, "Password must be at least 6 characters");
    u.setName(n.trim()); if (pw != null && !pw.isBlank()) u.setPassword(enc.encode(pw));
    if (b.containsKey("photo")) {
      String ph = b.get("photo");
      if (ph == null || ph.isBlank()) u.setPhoto(null);
      else if (!ph.startsWith("data:image/") || ph.length() > 400_000) throw new ApiException(400, "Photo must be an image under about 300 KB");
      else u.setPhoto(ph);
    }
    return profile(users.save(u));
  }
}