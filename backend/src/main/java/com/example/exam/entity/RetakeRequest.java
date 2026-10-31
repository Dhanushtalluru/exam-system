package com.example.exam.entity;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;
@Entity @Table(name = "retake_requests") @Getter @Setter @NoArgsConstructor
public class RetakeRequest {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
  @ManyToOne(fetch = FetchType.LAZY, optional = false) private User user;
  @ManyToOne(fetch = FetchType.LAZY, optional = false) private Test test;
  @Column(length = 20, nullable = false) private String status;
  @Column(length = 500) private String reason;
  @Column(length = 500) private String adminNote;
  private Instant requestedAt;
  private Instant decidedAt;
}