"use strict";

const schema = `
  CREATE TABLE IF NOT EXISTS ops_assessment_versions (
    id TEXT PRIMARY KEY, family TEXT NOT NULL, version INTEGER NOT NULL,
    title TEXT NOT NULL, track TEXT NOT NULL CHECK(track IN ('digital','career')),
    definition TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('draft','published','closed','archived')),
    author TEXT NOT NULL, created_at INTEGER NOT NULL, published_at INTEGER,
    UNIQUE(family, version)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS ops_assessment_catalog ON ops_assessment_versions(state,track,published_at);
  CREATE TABLE IF NOT EXISTS ops_assessment_attempts (
    id TEXT PRIMARY KEY, version_id TEXT NOT NULL REFERENCES ops_assessment_versions(id),
    email TEXT NOT NULL REFERENCES registrations(email) ON UPDATE CASCADE ON DELETE CASCADE,
    started_at INTEGER NOT NULL, deadline_at INTEGER, submitted_at INTEGER, released_at INTEGER,
    revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
    display_order TEXT NOT NULL, draft TEXT NOT NULL, result TEXT,
    CHECK((submitted_at IS NULL AND result IS NULL AND released_at IS NULL)
      OR (submitted_at IS NOT NULL AND result IS NOT NULL))
  ) STRICT;
  CREATE UNIQUE INDEX IF NOT EXISTS ops_assessment_active_attempt ON ops_assessment_attempts(version_id,email)
    WHERE submitted_at IS NULL;
  CREATE INDEX IF NOT EXISTS ops_assessment_attempts_by_person ON ops_assessment_attempts(email,started_at);
  CREATE INDEX IF NOT EXISTS ops_assessment_attempts_by_version ON ops_assessment_attempts(version_id,started_at);
  CREATE TABLE IF NOT EXISTS ops_assessment_grants (
    version_id TEXT NOT NULL REFERENCES ops_assessment_versions(id),
    email TEXT NOT NULL REFERENCES registrations(email) ON UPDATE CASCADE ON DELETE CASCADE,
    extra INTEGER NOT NULL CHECK(extra BETWEEN 1 AND 20), PRIMARY KEY(version_id,email)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_assessment_questions (
    id TEXT PRIMARY KEY, track TEXT NOT NULL CHECK(track IN ('digital','career')), body TEXT NOT NULL,
    archived_at INTEGER, updated_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_assessment_question_use (
    question_id TEXT NOT NULL REFERENCES ops_assessment_questions(id),
    version_id TEXT NOT NULL REFERENCES ops_assessment_versions(id), PRIMARY KEY(question_id,version_id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_assessment_media (
    id TEXT PRIMARY KEY, content BLOB NOT NULL
  ) STRICT;
`;

function assessmentSchema(postgres = false) {
  return postgres ? schema.replace(/\) STRICT;/g, ");").replace(/\bINTEGER\b/g, "BIGINT").replace(/\bBLOB\b/g, "BYTEA") : schema;
}

module.exports = { assessmentSchema };
