-- Upgrade an EXISTING exam_db to the latest version. Safe to run more than once.
-- Run:  mysql -u root -p < database/upgrade.sql      (or open this file in MySQL Workbench and run it)
USE exam_db;

DROP PROCEDURE IF EXISTS add_col;
DROP PROCEDURE IF EXISTS fix_submission_index;
DELIMITER $$
CREATE PROCEDURE add_col(IN tbl VARCHAR(64), IN col VARCHAR(64), IN def VARCHAR(255))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tbl AND COLUMN_NAME = col) THEN
    SET @sql = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN `', col, '` ', def);
    PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
  END IF;
END$$
CREATE PROCEDURE fix_submission_index()
BEGIN
  DECLARE idx VARCHAR(64);
  SET idx = (SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY' LIMIT 1);
  IF idx IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND NON_UNIQUE = 1 AND COLUMN_NAME = 'user_id' AND SEQ_IN_INDEX = 1) THEN
      ALTER TABLE submissions ADD INDEX idx_sub_user (user_id);
    END IF;
    SET @sql = CONCAT('ALTER TABLE submissions DROP INDEX `', idx, '`');
    PREPARE st FROM @sql; EXECUTE st; DEALLOCATE PREPARE st;
  END IF;
END$$
DELIMITER ;

-- questions
CALL add_col('questions', 'description', 'VARCHAR(2000)');
CALL add_col('questions', 'image_data', 'LONGTEXT');
CALL add_col('questions', 'topic', 'VARCHAR(100)');
CALL add_col('questions', 'section', 'VARCHAR(100)');
CALL add_col('questions', 'section_minutes', 'INT');
CALL add_col('questions', 'audio_data', 'LONGTEXT');
CALL add_col('questions', 'play_limit', 'INT');
ALTER TABLE questions MODIFY COLUMN type VARCHAR(30) NOT NULL;
ALTER TABLE questions MODIFY COLUMN correct_answer VARCHAR(2000);

-- other tables
CALL add_col('answers', 'image_data', 'LONGTEXT');
CALL add_col('tests', 'restricted', 'BIT NOT NULL DEFAULT 0');
CALL add_col('tests', 'min_sit_percent', 'INT DEFAULT 0');
CALL add_col('tests', 'layout', 'VARCHAR(20)');
CALL add_col('users', 'photo', 'LONGTEXT');
CALL add_col('submissions', 'attempt', 'INT NOT NULL DEFAULT 1');

-- new tables
CREATE TABLE IF NOT EXISTS test_allowed_users (
  test_id BIGINT NOT NULL, user_id BIGINT NOT NULL,
  PRIMARY KEY (test_id, user_id),
  FOREIGN KEY (test_id) REFERENCES tests(id), FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS option_images (
  question_id BIGINT NOT NULL, position INT NOT NULL, image_data LONGTEXT,
  PRIMARY KEY (question_id, position), FOREIGN KEY (question_id) REFERENCES questions(id)
);
CREATE TABLE IF NOT EXISTS retake_requests (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL, test_id BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL, reason VARCHAR(500), admin_note VARCHAR(500),
  requested_at DATETIME(6), decided_at DATETIME(6),
  FOREIGN KEY (user_id) REFERENCES users(id), FOREIGN KEY (test_id) REFERENCES tests(id)
);

-- retakes need several submissions per student and test: remove the old one-attempt unique index
CALL fix_submission_index();

DROP PROCEDURE add_col;
DROP PROCEDURE fix_submission_index;

-- check the result
SHOW COLUMNS FROM questions;
SHOW INDEX FROM submissions;
