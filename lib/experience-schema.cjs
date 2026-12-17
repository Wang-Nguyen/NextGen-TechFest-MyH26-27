function experienceSchema(postgres = false) {
  const sql = `
  CREATE TABLE IF NOT EXISTS ops_experiences (
    id TEXT PRIMARY KEY, config TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
    site_id TEXT REFERENCES ops_sites(id), version_id TEXT REFERENCES ops_assessment_versions(id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_experience_mentors (
    activity TEXT NOT NULL REFERENCES ops_experiences(id), mentor TEXT NOT NULL REFERENCES ops_staff(id),
    PRIMARY KEY(activity,mentor)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS experience_mentor ON ops_experience_mentors(mentor,activity);
  CREATE TABLE IF NOT EXISTS ops_experience_work (
    id TEXT PRIMARY KEY, activity TEXT NOT NULL REFERENCES ops_experiences(id),
    owner TEXT NOT NULL REFERENCES registrations(email) ON UPDATE CASCADE,
    registered INTEGER NOT NULL, team TEXT NOT NULL, team_ref TEXT,
    state TEXT NOT NULL DEFAULT 'new' CHECK(state IN ('new','draft','sent','grading','revise','graded')),
    revision INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 0,
    released INTEGER, result TEXT, UNIQUE(activity,id), UNIQUE(activity,team_ref)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS experience_queue ON ops_experience_work(activity,state,registered);
  CREATE TABLE IF NOT EXISTS ops_experience_members (
    activity TEXT NOT NULL, work TEXT NOT NULL, email TEXT NOT NULL REFERENCES registrations(email) ON UPDATE CASCADE,
    code TEXT NOT NULL, school TEXT NOT NULL, classroom TEXT NOT NULL,
    PRIMARY KEY(activity,email), FOREIGN KEY(activity,work) REFERENCES ops_experience_work(activity,id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS experience_member ON ops_experience_members(email,activity);
  CREATE INDEX IF NOT EXISTS experience_group ON ops_experience_members(work);
  CREATE TABLE IF NOT EXISTS ops_experience_images (
    id TEXT PRIMARY KEY, work TEXT NOT NULL REFERENCES ops_experience_work(id),
    created INTEGER NOT NULL, thumb BLOB NOT NULL, content BLOB NOT NULL, UNIQUE(work,id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS experience_expiry ON ops_experience_images(created);
  CREATE INDEX IF NOT EXISTS experience_upload ON ops_experience_images(work,created);
  CREATE TABLE IF NOT EXISTS ops_experience_versions (
    work TEXT NOT NULL REFERENCES ops_experience_work(id), version INTEGER NOT NULL,
    note TEXT NOT NULL, link TEXT NOT NULL, submitted INTEGER, saved INTEGER NOT NULL,
    PRIMARY KEY(work,version)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS ops_experience_photos (
    work TEXT NOT NULL, version INTEGER NOT NULL, image TEXT NOT NULL, position INTEGER NOT NULL,
    PRIMARY KEY(work,version,image), FOREIGN KEY(work,version) REFERENCES ops_experience_versions(work,version),
    FOREIGN KEY(work,image) REFERENCES ops_experience_images(work,id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS experience_attachment ON ops_experience_photos(image,work);
  CREATE TABLE IF NOT EXISTS ops_experience_marks (
    work TEXT NOT NULL, version INTEGER NOT NULL, revision INTEGER NOT NULL, actor TEXT NOT NULL,
    recorded INTEGER NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL,
    PRIMARY KEY(work,revision), FOREIGN KEY(work,version) REFERENCES ops_experience_versions(work,version)
  ) STRICT;
  `;
  return postgres ? sql.replaceAll(" STRICT;", ";").replaceAll("INTEGER", "BIGINT").replaceAll("BLOB", "BYTEA") : sql;
}
module.exports = { experienceSchema };
