import { afterEach, describe, expect, it, vi } from "vitest";
import { sendProgramReminders } from "../../lib/program-reminders";
import { GET } from "../../app/api/cron/program-reminders/route";

vi.mock("../../lib/program-reminders", () => ({ sendProgramReminders: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("daily reminder endpoint", () => {
  it("rejects missing or incorrect cron bearer tokens", async () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret");

    expect((await GET(new Request("https://techfest.test/api/cron/program-reminders"))).status).toBe(401);
    expect((await GET(new Request("https://techfest.test/api/cron/program-reminders", {
      headers: { authorization: "Bearer wrong" },
    }))).status).toBe(401);
    expect(sendProgramReminders).not.toHaveBeenCalled();
  });

  it("requires a configured secret and runs the reminder job for an authorized cron", async () => {
    expect((await GET(new Request("https://techfest.test/api/cron/program-reminders", {
      headers: { authorization: "Bearer anything" },
    }))).status).toBe(401);

    vi.stubEnv("CRON_SECRET", "test-cron-secret");
    vi.mocked(sendProgramReminders).mockResolvedValue({ day: "2026-12-18", sent: 2, skipped: 1, failed: 0, configured: true });
    const response = await GET(new Request("https://techfest.test/api/cron/program-reminders", {
      headers: { authorization: "Bearer test-cron-secret" },
    }));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({ sent: 2, skipped: 1 });
    expect(sendProgramReminders).toHaveBeenCalledOnce();
  });

  it("reports a provider configuration failure as a retryable response", async () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret");
    vi.mocked(sendProgramReminders).mockResolvedValue({ day: "2026-12-18", sent: 0, skipped: 0, failed: 0, configured: false });

    const response = await GET(new Request("https://techfest.test/api/cron/program-reminders", {
      headers: { authorization: "Bearer test-cron-secret" },
    }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ configured: false });
  });

  it("returns a retryable response if one or more reminders fail to send", async () => {
    vi.stubEnv("CRON_SECRET", "test-cron-secret");
    vi.mocked(sendProgramReminders).mockResolvedValue({ day: "2026-12-18", sent: 2, skipped: 0, failed: 1, configured: true });

    const response = await GET(new Request("https://techfest.test/api/cron/program-reminders", {
      headers: { authorization: "Bearer test-cron-secret" },
    }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ sent: 2, failed: 1 });
  });
});