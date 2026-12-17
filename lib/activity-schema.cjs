function activitySchema(postgres = false) {
  const integer = postgres ? "BIGINT" : "INTEGER";
  const strict = postgres ? "" : " STRICT";
  return `
    CREATE TABLE IF NOT EXISTS ops_personal_qr (
      email TEXT PRIMARY KEY REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      code TEXT UNIQUE NOT NULL
    )${strict};
    CREATE TABLE IF NOT EXISTS ops_activity_qr (
      token TEXT PRIMARY KEY NOT NULL,
      qr_id TEXT REFERENCES ops_program_qr(id) ON DELETE CASCADE,
      activity_id TEXT NOT NULL,
      bank_id TEXT UNIQUE REFERENCES ops_banks(id) ON DELETE CASCADE,
      version_id TEXT UNIQUE REFERENCES ops_assessment_versions(id) ON DELETE CASCADE,
      CHECK((qr_id IS NOT NULL AND bank_id IS NULL AND version_id IS NULL) OR
        (qr_id IS NULL AND ((bank_id IS NULL) <> (version_id IS NULL)))),
      UNIQUE(qr_id,activity_id)
    )${strict};
    CREATE TABLE IF NOT EXISTS ops_activity_visits (
      token TEXT NOT NULL REFERENCES ops_activity_qr(token) ON DELETE CASCADE,
      email TEXT NOT NULL REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
      scanned_at ${integer} NOT NULL,
      PRIMARY KEY(token,email)
    )${strict};
    CREATE INDEX IF NOT EXISTS ops_visits_email ON ops_activity_visits(email);
  `;
}

module.exports = { activitySchema };
