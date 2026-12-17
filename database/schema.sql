-- AcePeople AI - Relational MySQL 8+ Schema
-- Fictional demo data & HR policies only.

CREATE DATABASE IF NOT EXISTS acepeople_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE acepeople_ai;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS learning_milestones;
DROP TABLE IF EXISTS learning_roadmaps;
DROP TABLE IF EXISTS employee_skills;
DROP TABLE IF EXISTS role_requirements;
DROP TABLE IF EXISTS career_roles;
DROP TABLE IF EXISTS workflow_requests;
DROP TABLE IF EXISTS ticket_comments;
DROP TABLE IF EXISTS tickets;
DROP TABLE IF EXISTS ai_feedback;
DROP TABLE IF EXISTS chat_messages;
DROP TABLE IF EXISTS knowledge_gaps;
DROP TABLE IF EXISTS conversations;
DROP TABLE IF EXISTS knowledge_chunks;
DROP TABLE IF EXISTS knowledge_documents;
DROP TABLE IF EXISTS employee_leave_balances;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS departments;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  code VARCHAR(20) NOT NULL UNIQUE,
  lead_name VARCHAR(120) NOT NULL,
  sla_target_hours INT NOT NULL DEFAULT 24,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('employee', 'hr_admin') NOT NULL DEFAULT 'employee',
  department_id INT NOT NULL,
  job_title VARCHAR(120) NOT NULL,
  location VARCHAR(100) NOT NULL DEFAULT 'Bengaluru (Hybrid)',
  manager_name VARCHAR(120) NULL,
  joined_date DATE NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
  INDEX idx_users_role (role),
  INDEX idx_users_department (department_id)
) ENGINE=InnoDB;

CREATE TABLE employee_leave_balances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  leave_year INT NOT NULL,
  annual_total DECIMAL(5,1) NOT NULL DEFAULT 18.0,
  annual_used DECIMAL(5,1) NOT NULL DEFAULT 0.0,
  sick_total DECIMAL(5,1) NOT NULL DEFAULT 10.0,
  sick_used DECIMAL(5,1) NOT NULL DEFAULT 0.0,
  casual_total DECIMAL(5,1) NOT NULL DEFAULT 6.0,
  casual_used DECIMAL(5,1) NOT NULL DEFAULT 0.0,
  parental_total DECIMAL(5,1) NOT NULL DEFAULT 60.0,
  parental_used DECIMAL(5,1) NOT NULL DEFAULT 0.0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_leave_user_year (user_id, leave_year),
  CONSTRAINT fk_leave_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE knowledge_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General HR',
  source_type ENUM('pdf', 'manual', 'gap_generated') NOT NULL DEFAULT 'manual',
  original_filename VARCHAR(255) NULL,
  file_size_bytes INT NULL,
  raw_text MEDIUMTEXT NOT NULL,
  cleaned_text MEDIUMTEXT NOT NULL,
  chunk_count INT NOT NULL DEFAULT 0,
  ingestion_status ENUM('uploaded', 'extracting', 'chunking', 'embedding', 'published', 'published_keyword_only', 'failed') NOT NULL DEFAULT 'uploaded',
  retrieval_mode ENUM('embedding', 'keyword_fallback') NOT NULL DEFAULT 'keyword_fallback',
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  error_message TEXT NULL,
  uploaded_by INT NOT NULL,
  published_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_docs_status (status),
  INDEX idx_docs_category (category)
) ENGINE=InnoDB;

CREATE TABLE knowledge_chunks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  document_id INT NOT NULL,
  chunk_index INT NOT NULL,
  section_heading VARCHAR(200) NULL,
  content TEXT NOT NULL,
  keywords_json JSON NULL,
  char_count INT NOT NULL DEFAULT 0,
  token_estimate INT NOT NULL DEFAULT 0,
  embedding_json LONGTEXT NULL,
  embedding_model VARCHAR(80) NULL,
  embedding_status ENUM('embedded', 'keyword_only', 'failed') NOT NULL DEFAULT 'keyword_only',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chunk_document FOREIGN KEY (document_id) REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  UNIQUE KEY uq_doc_chunk_idx (document_id, chunk_index),
  INDEX idx_chunk_status (embedding_status)
) ENGINE=InnoDB;

CREATE TABLE conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(180) NOT NULL DEFAULT 'New AcePilot Session',
  last_intent VARCHAR(80) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_conv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_conv_user_updated (user_id, updated_at)
) ENGINE=InnoDB;

CREATE TABLE knowledge_gaps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_text TEXT NOT NULL,
  normalized_topic VARCHAR(200) NOT NULL,
  detected_intent VARCHAR(80) NOT NULL DEFAULT 'policy_question',
  asked_by INT NOT NULL,
  conversation_id INT NULL,
  top_similarity DECIMAL(5,4) NOT NULL DEFAULT 0.0000,
  occurrence_count INT NOT NULL DEFAULT 1,
  status ENUM('open', 'in_progress', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
  ai_draft_title VARCHAR(200) NULL,
  ai_draft_content MEDIUMTEXT NULL,
  resolved_document_id INT NULL,
  resolved_by INT NULL,
  resolved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_gap_asked_by FOREIGN KEY (asked_by) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_gap_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
  CONSTRAINT fk_gap_resolved_doc FOREIGN KEY (resolved_document_id) REFERENCES knowledge_documents(id) ON DELETE SET NULL,
  CONSTRAINT fk_gap_resolved_by FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_gap_status (status),
  INDEX idx_gap_topic (normalized_topic)
) ENGINE=InnoDB;

CREATE TABLE chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender ENUM('user', 'assistant') NOT NULL,
  content MEDIUMTEXT NOT NULL,
  intent VARCHAR(80) NULL,
  confidence DECIMAL(5,4) NULL,
  response_mode ENUM('gemini', 'fallback') NULL,
  retrieval_mode ENUM('embedding', 'keyword_fallback', 'hybrid', 'none') NULL,
  citations_json JSON NULL,
  rag_trace_json JSON NULL,
  latency_ms INT NULL,
  knowledge_gap_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_gap FOREIGN KEY (knowledge_gap_id) REFERENCES knowledge_gaps(id) ON DELETE SET NULL,
  INDEX idx_msg_conv_created (conversation_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE ai_feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  message_id INT NOT NULL,
  user_id INT NOT NULL,
  rating ENUM('helpful', 'not_helpful') NOT NULL,
  comment VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_feedback_msg_user (message_id, user_id),
  CONSTRAINT fk_fb_message FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE,
  CONSTRAINT fk_fb_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tickets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ticket_number VARCHAR(32) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(80) NOT NULL,
  priority ENUM('low', 'medium', 'high', 'urgent') NOT NULL DEFAULT 'medium',
  sentiment ENUM('positive', 'neutral', 'frustrated', 'urgent') NOT NULL DEFAULT 'neutral',
  department_id INT NOT NULL,
  assigned_to INT NULL,
  ai_summary VARCHAR(500) NULL,
  ai_suggested_resolution TEXT NULL,
  ai_source ENUM('gemini', 'fallback') NOT NULL DEFAULT 'fallback',
  ai_confidence DECIMAL(5,4) NOT NULL DEFAULT 0.7000,
  status ENUM('open', 'in_progress', 'resolved', 'closed') NOT NULL DEFAULT 'open',
  sla_due_at DATETIME NOT NULL,
  resolved_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ticket_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ticket_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ticket_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_tickets_status_priority (status, priority),
  INDEX idx_tickets_dept (department_id),
  INDEX idx_tickets_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE ticket_comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id INT NOT NULL,
  author_id INT NOT NULL,
  body TEXT NOT NULL,
  is_internal TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tc_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
  CONSTRAINT fk_tc_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE workflow_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_number VARCHAR(32) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  workflow_type ENUM('leave', 'reimbursement', 'it_provisioning') NOT NULL,
  title VARCHAR(180) NOT NULL,
  details_json JSON NOT NULL,
  eligibility_passed TINYINT(1) NOT NULL DEFAULT 0,
  exception_reason VARCHAR(400) NULL,
  ai_recommendation TEXT NULL,
  ai_source ENUM('gemini', 'fallback') NOT NULL DEFAULT 'fallback',
  approval_mode ENUM('auto_approved', 'human_review') NOT NULL DEFAULT 'human_review',
  status ENUM('auto_approved', 'pending_admin_approval', 'approved', 'rejected') NOT NULL DEFAULT 'pending_admin_approval',
  reviewed_by INT NULL,
  review_notes VARCHAR(500) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_wf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wf_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_wf_type_status (workflow_type, status),
  INDEX idx_wf_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE career_roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  title VARCHAR(140) NOT NULL,
  department_id INT NOT NULL,
  level VARCHAR(40) NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_role_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE role_requirements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role_id INT NOT NULL,
  skill_name VARCHAR(100) NOT NULL,
  category VARCHAR(80) NOT NULL,
  required_level TINYINT NOT NULL DEFAULT 3,
  weight DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  recommended_resource VARCHAR(255) NOT NULL,
  CONSTRAINT fk_req_role FOREIGN KEY (role_id) REFERENCES career_roles(id) ON DELETE CASCADE,
  UNIQUE KEY uq_role_skill (role_id, skill_name)
) ENGINE=InnoDB;

CREATE TABLE employee_skills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  skill_name VARCHAR(100) NOT NULL,
  proficiency_level TINYINT NOT NULL DEFAULT 1,
  years_experience DECIMAL(3,1) NOT NULL DEFAULT 0.5,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_es_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_user_skill (user_id, skill_name)
) ENGINE=InnoDB;

CREATE TABLE learning_roadmaps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  target_role_id INT NOT NULL,
  coverage_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  matched_count INT NOT NULL DEFAULT 0,
  partial_count INT NOT NULL DEFAULT 0,
  missing_count INT NOT NULL DEFAULT 0,
  ai_explanation TEXT NULL,
  ai_source ENUM('gemini', 'fallback') NOT NULL DEFAULT 'fallback',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_lr_role FOREIGN KEY (target_role_id) REFERENCES career_roles(id) ON DELETE RESTRICT,
  INDEX idx_lr_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE learning_milestones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  roadmap_id INT NOT NULL,
  skill_name VARCHAR(100) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  resource_type ENUM('course', 'project', 'mentorship', 'certification') NOT NULL DEFAULT 'course',
  estimated_hours INT NOT NULL DEFAULT 6,
  priority_order INT NOT NULL DEFAULT 1,
  status ENUM('pending', 'in_progress', 'completed') NOT NULL DEFAULT 'pending',
  completed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lm_roadmap FOREIGN KEY (roadmap_id) REFERENCES learning_roadmaps(id) ON DELETE CASCADE,
  INDEX idx_lm_status (status)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  actor_id INT NULL,
  actor_role VARCHAR(40) NOT NULL DEFAULT 'system',
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) NULL,
  details_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_action_created (action, created_at),
  INDEX idx_audit_entity (entity_type, entity_id)
) ENGINE=InnoDB;
