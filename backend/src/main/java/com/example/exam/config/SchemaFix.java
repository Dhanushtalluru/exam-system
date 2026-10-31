package com.example.exam.config;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
/** Retakes need several submissions per student and test, so drop the old one-attempt unique index if it exists. */
@Slf4j @Component @Order(0) @RequiredArgsConstructor
public class SchemaFix implements CommandLineRunner {
  private final JdbcTemplate jdbc;
  @Override public void run(String... args) {
    try {
      List<String> names = jdbc.queryForList("SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY'", String.class);
      if (names.isEmpty()) return;
      Integer plain = jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND NON_UNIQUE = 1 AND COLUMN_NAME = 'user_id' AND SEQ_IN_INDEX = 1", Integer.class);
      if (plain == null || plain == 0) jdbc.execute("ALTER TABLE submissions ADD INDEX idx_sub_user (user_id)");
      for (String n : names) { jdbc.execute("ALTER TABLE submissions DROP INDEX `" + n + "`"); log.info("Dropped unique index {} on submissions to allow retakes", n); }
    } catch (Exception e) { log.warn("Could not relax the one-attempt constraint on submissions: {}", e.getMessage()); }
  }
}