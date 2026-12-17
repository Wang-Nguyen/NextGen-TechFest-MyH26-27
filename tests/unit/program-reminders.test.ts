import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../lib/store";
import { rows } from "../../lib/admin-operations";
import { deliverAccountMessage, getVerificationDelivery } from "../../lib/mail";
import { sendProgramReminders } from "../../lib/program-reminders";

vi.mock("../../lib/mail", () => ({
  deliverAccountMessage: vi.fn(),
  getVerificationDelivery: vi.fn(),
}));

const globals = globalThis as typeof globalThis & { techfestDb?: ReturnType<typeof db> };
const now = Date.UTC(2026, 11, 17, 12);
let directory: string;
let database: DatabaseSync;
const previewDelivery = { transport: "preview", mode: "preview", from: "TechFest <no-reply@techfest.test>" } as const;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "techfest-reminders-"));
  vi.stubEnv("DATABASE_PATH", join(directory, "fixture.sqlite"));
  vi.stubEnv("TECHFEST_DATABASE_URL", "");
  vi.spyOn(Date, "now").mockReturnValue(now);
  vi.mocked(getVerificationDelivery).mockReturnValue(previewDelivery);
  vi.mocked(deliverAccountMessage).mockResolvedValue(undefined);
  database = db() as DatabaseSync;
  rows("SELECT 1");
});

afterEach(() => {
  database.close();
  delete globals.techfestDb;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true });
});

function addRegistration({ email, code, day = "2026-12-18", locked = false, deleted = false, ended = false, removed = false }:
  { email: string; code: string; day?: string; locked?: boolean; deleted?: boolean; ended?: boolean; removed?: boolean }) {
  const site = `site-${code}`;
  database.prepare(`INSERT INTO registrations(email,first_name,last_name,birth_date,phone,student_id,verified_at,
    delivery_mode,locked_at,deleted_at) VALUES(?,'An','Lê','2000-01-01','+84901234567','',1,'preview',?,?)`)
    .run(email, locked ? now : null, deleted ? now : null);
  database.prepare("INSERT INTO ops_sites(id,label,venue,day,capacity,status) VALUES(?,?,?, ?,10,'published')")
    .run(site, "Ngày hội STEM", "Trung tâm TechFest", day);
  database.prepare(`INSERT INTO ops_site_versions(site_id,version,label,venue,day,capacity,published_at)
    VALUES(?,1,'Ngày hội STEM','Trung tâm TechFest',?,10,?)`).run(site, day, now - 60_000);
  database.prepare("INSERT INTO ops_site_editorial(site_id,version,details) VALUES(?,1,?)")
    .run(site, JSON.stringify({ summary: "Ngày hội khám phá công nghệ.",
      agenda: JSON.stringify([{ day, time: "09:30", title: "Khai mạc", location: "Sân khấu" }]) }));
  database.prepare(`INSERT INTO ops_program_registrations(site_id,track_id,email,participant_name,answers,submitted_at,
    registration_code,form_version) VALUES(?,NULL,?,'Lê An','[]',?,?, 'test')`).run(site, email, now - 1, code);
  if (ended) database.prepare("INSERT INTO ops_program_endings(site_id,ended_at) VALUES(?,?)").run(site, now - 1);
  if (removed) database.prepare("INSERT INTO ops_removed_sites(site_id) VALUES(?)").run(site);
}

describe("daily program reminders", () => {
  it("emails active registrations for tomorrow with the published program time and skips duplicates", async () => {
    addRegistration({ email: "an@example.com", code: "registration-tomorrow" });
    addRegistration({ email: "binh@example.com", code: "registration-next-week", day: "2026-12-19" });

    await expect(sendProgramReminders(now)).resolves.toMatchObject({ day: "2026-12-18", sent: 1, skipped: 0, failed: 0 });
    expect(deliverAccountMessage).toHaveBeenCalledTimes(1);
    expect(deliverAccountMessage).toHaveBeenCalledWith(previewDelivery, expect.objectContaining({
      to: "an@example.com", subject: "Nhắc lịch ngày hội TechFest: Ngày hội STEM",
      text: expect.stringContaining("18/12/2026 lúc 09:30 (GMT+7)"),
    }), expect.stringContaining("Ngày hội khám phá công nghệ."));
    expect(rows("SELECT registration_code,event_day,sent FROM ops_day_reminders")).toEqual([
      { registration_code: "registration-tomorrow", event_day: "2026-12-18", sent: now },
    ]);

    await expect(sendProgramReminders(now)).resolves.toMatchObject({ sent: 0, skipped: 1, failed: 0 });
    expect(deliverAccountMessage).toHaveBeenCalledTimes(1);
  });

  it("releases a failed email claim so the next cron run can retry", async () => {
    addRegistration({ email: "an@example.com", code: "registration-retry" });
    vi.mocked(deliverAccountMessage).mockRejectedValueOnce(new Error("mail provider unavailable"));

    await expect(sendProgramReminders(now)).resolves.toMatchObject({ sent: 0, failed: 1 });
    expect(rows("SELECT registration_code FROM ops_day_reminders")).toEqual([]);
    await expect(sendProgramReminders(now)).resolves.toMatchObject({ sent: 1, failed: 0 });
    expect(deliverAccountMessage).toHaveBeenCalledTimes(2);
  });

  it("does not email locked, deleted, removed, or ended program registrations", async () => {
    addRegistration({ email: "locked@example.com", code: "registration-locked", locked: true });
    addRegistration({ email: "deleted@example.com", code: "registration-deleted", deleted: true });
    addRegistration({ email: "removed@example.com", code: "registration-removed", removed: true });
    addRegistration({ email: "ended@example.com", code: "registration-ended", ended: true });

    await expect(sendProgramReminders(now)).resolves.toMatchObject({ sent: 0, skipped: 0, failed: 0 });
    expect(deliverAccountMessage).not.toHaveBeenCalled();
    expect(rows("SELECT registration_code FROM ops_day_reminders")).toEqual([]);
  });

  it("does nothing when no email delivery provider is configured", async () => {
    vi.mocked(getVerificationDelivery).mockReturnValue(null);
    addRegistration({ email: "an@example.com", code: "registration-unconfigured" });

    await expect(sendProgramReminders(now)).resolves.toMatchObject({ configured: false, sent: 0 });
    expect(deliverAccountMessage).not.toHaveBeenCalled();
  });
});