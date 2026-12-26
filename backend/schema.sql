CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS org_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  local_name TEXT NOT NULL,
  years_operating INTEGER NOT NULL,
  team_size INTEGER NOT NULL,
  annual_budget_usd INTEGER NOT NULL,
  audited_years INTEGER NOT NULL,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teammates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  initials TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  funder TEXT NOT NULL,
  type TEXT NOT NULL,
  state TEXT NOT NULL,
  currency TEXT NOT NULL,
  budget_min INTEGER NOT NULL,
  budget_max INTEGER NOT NULL,
  deadline TEXT NOT NULL,
  internal_review_deadline TEXT NOT NULL,
  expected_result_date TEXT,
  eligibility_summary TEXT NOT NULL,
  document_text TEXT NOT NULL,
  simulated INTEGER NOT NULL DEFAULT 1,
  extracted_at TEXT,
  extraction_mode_label TEXT,
  evaluation_criteria_json TEXT NOT NULL DEFAULT '[]',
  required_documents_json TEXT NOT NULL DEFAULT '[]',
  section_outline_json TEXT NOT NULL DEFAULT '[]',
  fit_json TEXT NOT NULL,
  submission_json TEXT,
  notice_received_at TEXT NOT NULL,
  ready_reached_at TEXT,
  timeline_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS requirements (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  mandatory INTEGER NOT NULL DEFAULT 1,
  done INTEGER NOT NULL DEFAULT 0,
  source_quote TEXT NOT NULL,
  needs_human_review INTEGER NOT NULL DEFAULT 0,
  from_gap INTEGER NOT NULL DEFAULT 0,
  assignee_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_requirements_opp ON requirements(opportunity_id);

CREATE TABLE IF NOT EXISTS proposal_sections (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  mandatory INTEGER NOT NULL DEFAULT 1,
  word_limit INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'DRAFT',
  assignee_id TEXT,
  paragraphs_json TEXT NOT NULL DEFAULT '[]',
  comments_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL,
  approved_at TEXT,
  approved_by TEXT,
  FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sections_opp ON proposal_sections(opportunity_id);

CREATE TABLE IF NOT EXISTS answer_library (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  content TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  entity_title TEXT,
  status TEXT NOT NULL,
  details TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_events(timestamp DESC);

CREATE TABLE IF NOT EXISTS gateway_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  task TEXT NOT NULL,
  mode TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  opportunity_id TEXT NOT NULL,
  input_chars INTEGER NOT NULL,
  output_summary TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gateway_ts ON gateway_logs(timestamp DESC);
