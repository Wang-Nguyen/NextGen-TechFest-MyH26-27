exports.accountSchema = (postgres=false) => {
  const sql = `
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
