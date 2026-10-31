package com.example.exam.entity;
import com.example.exam.entity.Enums.QType;
import jakarta.persistence.*;
import java.util.*;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import lombok.*;
@Entity @Table(name = "questions") @Getter @Setter @NoArgsConstructor
public class Question {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
  @ManyToOne(fetch = FetchType.LAZY, optional = false) private Test test;
  @Enumerated(EnumType.STRING) @Column(columnDefinition = "VARCHAR(30)") private QType type;
  @Column(name = "question_text", length = 2000) private String text;
  private double marks;
  @ElementCollection(fetch = FetchType.EAGER) @CollectionTable(name = "options", joinColumns = @JoinColumn(name = "question_id"))
  @Column(name = "option_value") @OrderColumn(name = "position") private List<String> options = new ArrayList<>();
  @Column(length = 2000) private String correctAnswer;
  @Column(length = 2000) private String description;
  @Column(length = 100) private String topic;
  @Column(length = 100) private String section;
  @Column(columnDefinition = "LONGTEXT") private String audioData;
  private Integer playLimit;
  private Integer sectionMinutes;
  @ElementCollection(fetch = FetchType.EAGER) @Fetch(FetchMode.SUBSELECT) @CollectionTable(name = "option_images", joinColumns = @JoinColumn(name = "question_id"))
  @Column(name = "image_data", columnDefinition = "LONGTEXT") @OrderColumn(name = "position") private List<String> optionImages = new ArrayList<>();
  @Column(columnDefinition = "LONGTEXT") private String imageData;
}