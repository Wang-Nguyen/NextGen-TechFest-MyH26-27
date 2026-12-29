exports.unitSchema = `
    CREATE TABLE IF NOT EXISTS ops_staff_units (
      staff TEXT PRIMARY KEY REFERENCES ops_staff(id) ON DELETE CASCADE,
      school_id TEXT NOT NULL REFERENCES ops_schools(id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_units (
      kind TEXT NOT NULL, program TEXT NOT NULL, school_id TEXT NOT NULL REFERENCES ops_schools(id),
      PRIMARY KEY(kind,program)
    ) STRICT;
`;

exports.accountSchema = (postgres=false) => {
  const sql = `
    ${exports.unitSchema}
    CREATE TABLE IF NOT EXISTS participant_phone_proofs (
      email TEXT PRIMARY KEY REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      phone TEXT NOT NULL, verified_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_staff_sms (
      actor TEXT PRIMARY KEY, phone TEXT NOT NULL, session_hash TEXT NOT NULL,
      sent_at INTEGER NOT NULL, sid TEXT, attempts INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_owner_phone (
      account TEXT PRIMARY KEY, phone TEXT NOT NULL, verified_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_staff_phones (
      staff_id TEXT PRIMARY KEY REFERENCES ops_staff(id) ON DELETE CASCADE,
      phone TEXT NOT NULL, verified_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS participant_sms (
      email TEXT PRIMARY KEY REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      phone TEXT NOT NULL, session_hash TEXT NOT NULL, sent_at INTEGER NOT NULL, sid TEXT, attempts INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS participant_sms_limits (
      bucket TEXT PRIMARY KEY, started INTEGER NOT NULL, uses INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_judge_reviews (
      entry_id TEXT NOT NULL, judge_id TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
      feedback TEXT NOT NULL, submitted INTEGER, PRIMARY KEY(entry_id,judge_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_role_restrictions (
      role TEXT NOT NULL, capability TEXT NOT NULL, PRIMARY KEY(role,capability)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_staff_changes (
      id TEXT PRIMARY KEY, staff TEXT NOT NULL, actor TEXT NOT NULL, recorded INTEGER NOT NULL,
      previous_state TEXT, next_state TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_work_access (
      kind TEXT NOT NULL, program TEXT NOT NULL, staff TEXT NOT NULL, permission TEXT NOT NULL,
      PRIMARY KEY(kind,program,staff,permission)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_program_work (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, program TEXT NOT NULL, title TEXT NOT NULL,
      assignee TEXT NOT NULL, creator TEXT NOT NULL, status TEXT NOT NULL, result TEXT NOT NULL,
      feedback TEXT NOT NULL, reviewer TEXT, updated INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_archived_work (
      task TEXT PRIMARY KEY REFERENCES ops_program_work(id) ON DELETE CASCADE
    ) STRICT;
    CREATE INDEX IF NOT EXISTS work_program ON ops_program_work(kind,program);
    CREATE INDEX IF NOT EXISTS work_assignee ON ops_program_work(assignee);
    CREATE TABLE IF NOT EXISTS ops_event_tests (
      site_id TEXT NOT NULL REFERENCES ops_sites(id), track TEXT NOT NULL, version_id TEXT NOT NULL,
      PRIMARY KEY(site_id,track)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_incidents (
      id TEXT PRIMARY KEY, site_id TEXT NOT NULL REFERENCES ops_sites(id), title TEXT NOT NULL,
      created INTEGER NOT NULL, reporter TEXT NOT NULL, resolved INTEGER, resolution TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_event_reports (
      site_id TEXT PRIMARY KEY REFERENCES ops_sites(id), created INTEGER NOT NULL,
      deadline INTEGER NOT NULL, summary TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_site_settings (
      revision INTEGER PRIMARY KEY, settings TEXT NOT NULL, author TEXT NOT NULL, created INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_image_permissions (
      email TEXT PRIMARY KEY REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      granted INTEGER NOT NULL CHECK(granted IN (0,1)), policy TEXT NOT NULL, updated INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_contacts (
      account TEXT PRIMARY KEY, email TEXT NOT NULL, phone TEXT NOT NULL, avatar TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ops_notifications (
      id TEXT PRIMARY KEY, recipient TEXT NOT NULL, message TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ops_notifications_inbox ON ops_notifications(recipient,seen,created);
    CREATE TABLE IF NOT EXISTS ops_recovery (
      staff_id TEXT PRIMARY KEY REFERENCES ops_staff(id) ON DELETE CASCADE, digest TEXT NOT NULL
    ) STRICT;
`;
  return postgres ? sql.replaceAll(" STRICT;", ";").replaceAll(" INTEGER", " BIGINT") : sql;
};
