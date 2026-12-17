import { deliverAccountMessage, getVerificationDelivery } from "./mail";
import { rows } from "./admin-operations";
import { editorialData, localProgramDateTime, programSchedule } from "./program-editorial";
import { db } from "./store";

const vietnamDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const reminderClaimTimeout = 15 * 60_000;
const reminderBatchSize = 5;

function tomorrowInVietnam(now = Date.now()) {
  const parts = Object.fromEntries(vietnamDate.formatToParts(now).map(({ type, value }) => [type, value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return tomorrow.toISOString().slice(0, 10);
}

function claimReminder(registrationCode: string, eventDay: string, now: number) {
  return Boolean(db().prepare(`
    INSERT INTO ops_day_reminders(registration_code,event_day,claimed)
    VALUES(?,?,?) ON CONFLICT(registration_code,event_day) DO UPDATE SET
      claimed=excluded.claimed WHERE sent IS NULL AND ops_day_reminders.claimed<?
  `).run(registrationCode, eventDay, now, now - reminderClaimTimeout).changes);
}

function releaseReminder(registrationCode: string, eventDay: string) {
  db().prepare("DELETE FROM ops_day_reminders WHERE registration_code=? AND event_day=? AND sent IS NULL")
    .run(registrationCode, eventDay);
}

function completeReminder(registrationCode: string, eventDay: string) {
  db().prepare("UPDATE ops_day_reminders SET sent=? WHERE registration_code=? AND event_day=? AND sent IS NULL")
    .run(Date.now(), registrationCode, eventDay);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;",
  }[character] ?? character));
}

function eventDetails(day: string, value: unknown) {
  const details = editorialData(value);
  const schedule = programSchedule(details.agenda);
  const item = schedule.find(entry => (entry.day === day || !entry.day) && entry.time &&
    Number.isFinite(localProgramDateTime(`${day}T${entry.time}`)));
  return {
    time: item ? `${day.split("-").reverse().join("/")} lúc ${item.time} (GMT+7)` : day.split("-").reverse().join("/"),
    summary: details.summary || "",
    activity: item?.title || "",
    activityVenue: item?.location || "",
  };
}

export async function sendProgramReminders(now = Date.now()) {
  const delivery = getVerificationDelivery();
  if (!delivery) return { day: tomorrowInVietnam(now), sent: 0, skipped: 0, failed: 0, configured: false };

  const day = tomorrowInVietnam(now);
  const registrations = rows(`
    SELECT r.registration_code,r.email,r.participant_name,v.label,v.day,v.venue,e.details
    FROM ops_program_registrations r
    JOIN ops_site_versions v ON v.site_id=r.site_id
      AND v.version=(SELECT MAX(version) FROM ops_site_versions WHERE site_id=r.site_id AND published_at IS NOT NULL AND published_at<=?)
    LEFT JOIN ops_site_editorial e ON e.site_id=v.site_id AND e.version=v.version
    LEFT JOIN ops_program_endings ending ON ending.site_id=v.site_id
    WHERE v.day=? AND r.registration_code IS NOT NULL
      AND v.site_id NOT IN (SELECT site_id FROM ops_removed_sites) AND ending.ended_at IS NULL
      AND r.email IN (SELECT email FROM registrations WHERE verified_at IS NOT NULL AND deleted_at IS NULL
        AND locked_at IS NULL AND delivery_mode=?)
    ORDER BY r.email,r.registration_code`, now, day, delivery.mode);

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (let offset = 0; offset < registrations.length; offset += reminderBatchSize) {
    await Promise.all(registrations.slice(offset, offset + reminderBatchSize).map(async registration => {
      const code = String(registration.registration_code);
      if (!claimReminder(code, day, now)) {
        skipped++;
        return;
      }
      const label = String(registration.label);
      const venue = String(registration.venue);
      const details = eventDetails(day, registration.details);
      const participant = String(registration.participant_name || "bạn");
      const subject = `Nhắc lịch ngày hội TechFest: ${label}`;
      const eventInfo = [details.summary && `Thông tin: ${details.summary}`, details.activity && `Hoạt động đầu tiên: ${details.activity}`,
        details.activityVenue && `Khu vực hoạt động: ${details.activityVenue}`].filter(Boolean).join("\n");
      const text = `Xin chào ${participant},\n\nĐây là lời nhắc trước 1 ngày cho ngày hội bạn đã đăng ký:\n\nChương trình: ${label}\nThời gian: ${details.time}\nĐịa điểm: ${venue}${eventInfo ? `\n${eventInfo}` : ""}\n\nVui lòng sắp xếp thời gian và mang theo thông tin đăng ký khi tham gia.\n\nTechFest`;
      const html = `<!doctype html><html lang="vi"><body style="font-family:Arial,sans-serif;color:#142c5e">
        <h1>Nhắc lịch ngày hội TechFest</h1>
        <p>Xin chào ${escapeHtml(participant)}, đây là lời nhắc trước 1 ngày cho chương trình bạn đã đăng ký.</p>
        <ul><li><strong>Chương trình:</strong> ${escapeHtml(label)}</li>
        <li><strong>Thời gian:</strong> ${escapeHtml(details.time)}</li>
        <li><strong>Địa điểm:</strong> ${escapeHtml(venue)}</li></ul>
        ${details.summary ? `<p><strong>Thông tin ngày hội:</strong> ${escapeHtml(details.summary)}</p>` : ""}
        ${details.activity ? `<p><strong>Hoạt động:</strong> ${escapeHtml(details.activity)}${details.activityVenue ? ` · ${escapeHtml(details.activityVenue)}` : ""}</p>` : ""}
        <p>Vui lòng sắp xếp thời gian và mang theo thông tin đăng ký khi tham gia.</p>
        </body></html>`;
      try {
        await deliverAccountMessage(delivery, { from: delivery.from, to: String(registration.email), subject, text }, html);
        completeReminder(code, day);
        sent++;
      } catch (error) {
        releaseReminder(code, day);
        failed++;
        console.error("TechFest program reminder failed", { code, error: error instanceof Error ? error.message : "unknown" });
      }
    }));
  }
  return { day, sent, skipped, failed, configured: true };
}