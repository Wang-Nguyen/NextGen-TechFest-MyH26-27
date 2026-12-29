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
  CREATE TABLE IF NOT EXISTS ops_mentor_patterns (
    id TEXT PRIMARY KEY, mentor TEXT NOT NULL REFERENCES ops_mentors(id) ON DELETE CASCADE,
    begins TEXT NOT NULL, finishes TEXT NOT NULL, venue TEXT NOT NULL, UNIQUE(mentor,begins)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_mentor_pattern_days (
    pattern TEXT NOT NULL REFERENCES ops_mentor_patterns(id) ON DELETE CASCADE, day TEXT NOT NULL, PRIMARY KEY(pattern,day)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_consultations (
    slot TEXT PRIMARY KEY REFERENCES ops_mentor_slots(id) ON DELETE CASCADE,
    state TEXT NOT NULL CHECK(state IN ('confirmed','done')), updated INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_booking_mail (
    id TEXT PRIMARY KEY, slot TEXT NOT NULL REFERENCES ops_mentor_slots(id) ON DELETE CASCADE,
    email TEXT NOT NULL REFERENCES registrations(email) ON DELETE CASCADE ON UPDATE CASCADE,
    kind TEXT NOT NULL, due INTEGER NOT NULL, claimed INTEGER, sent INTEGER
  ) STRICT;
  CREATE INDEX IF NOT EXISTS ops_booking_due ON ops_booking_mail(sent,due);
  CREATE TABLE IF NOT EXISTS ops_consultation_requests (
    id TEXT PRIMARY KEY, site TEXT NOT NULL, event_name TEXT NOT NULL, activity TEXT NOT NULL,
    venue TEXT NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL,
    participant TEXT NOT NULL REFERENCES registrations(email) ON UPDATE CASCADE ON DELETE CASCADE,
    booked INTEGER NOT NULL, assigned TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0,
    cancelled INTEGER, revision INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE UNIQUE INDEX IF NOT EXISTS consultation_time ON ops_consultation_requests(participant,starts) WHERE cancelled IS NULL;
  CREATE INDEX IF NOT EXISTS consultation_site ON ops_consultation_requests(site,starts);
  CREATE TABLE IF NOT EXISTS ops_request_mail (
    id TEXT PRIMARY KEY, request TEXT NOT NULL REFERENCES ops_consultation_requests(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, due INTEGER NOT NULL, claimed INTEGER, sent INTEGER
  ) STRICT;
  CREATE INDEX IF NOT EXISTS request_due ON ops_request_mail(sent,due);
  CREATE TABLE IF NOT EXISTS ops_day_reminders (
    registration_code TEXT NOT NULL REFERENCES ops_program_registrations(registration_code) ON DELETE CASCADE,
    event_day TEXT NOT NULL, claimed INTEGER NOT NULL, sent INTEGER,
    PRIMARY KEY(registration_code,event_day)
  ) STRICT;
  `;
  return postgres ? sql.replaceAll(" STRICT;", ";").replaceAll("INTEGER", "BIGINT") : sql;
}
module.exports = { bookingSchema };
