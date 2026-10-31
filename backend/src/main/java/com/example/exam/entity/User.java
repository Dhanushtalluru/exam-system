package com.example.exam.entity;
import com.example.exam.entity.Enums.Role;
import jakarta.persistence.*;
import lombok.*;
@Entity @Table(name = "users") @Getter @Setter @NoArgsConstructor
public class User {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
  private String name;
  @Column(unique = true, nullable = false) private String email;
  @Column(nullable = false) private String password;
  @Enumerated(EnumType.STRING) private Role role;
  @Column(columnDefinition = "LONGTEXT") private String photo;

}
