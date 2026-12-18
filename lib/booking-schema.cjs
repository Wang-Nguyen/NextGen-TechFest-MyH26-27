function bookingSchema(postgres = false) {
  const sql = `
  CREATE TABLE IF NOT EXISTS ops_mentors (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, specialty TEXT NOT NULL,
    bio TEXT NOT NULL, photo TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_mentor_owners (
    account TEXT PRIMARY KEY, mentor TEXT NOT NULL UNIQUE REFERENCES ops_mentors(id) ON DELETE CASCADE
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_mentor_slots (
    id TEXT PRIMARY KEY, mentor TEXT NOT NULL REFERENCES ops_mentors(id),
    starts INTEGER NOT NULL, ends INTEGER NOT NULL CHECK(ends>starts),
    venue TEXT NOT NULL, participant TEXT REFERENCES registrations(email) ON UPDATE CASCADE,
    booked INTEGER, UNIQUE(mentor,starts)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS mentor_participant ON ops_mentor_slots(participant,starts);
  CREATE TABLE IF NOT EXISTS ops_day_reminders (
    registration_code TEXT NOT NULL REFERENCES ops_program_registrations(registration_code) ON DELETE CASCADE,
    event_day TEXT NOT NULL, claimed INTEGER NOT NULL, sent INTEGER,
    PRIMARY KEY(registration_code,event_day)
  ) STRICT;
  `;
  return postgres ? sql.replaceAll(" STRICT;", ";").replaceAll("INTEGER", "BIGINT") : sql;
}
module.exports = { bookingSchema };
