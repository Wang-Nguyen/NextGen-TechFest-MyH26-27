import { afterEach, expect, it, vi } from "vitest";
import { GET } from "../../app/api/cron/operations/route";
import { sendBookingMail } from "../../lib/booking-mail";
import { rows } from "../../lib/admin-operations";

vi.mock("../../lib/admin-operations", () => ({ rows: vi.fn() }));
vi.mock("../../lib/assessment-store", () => ({ closeExpiredAttempts: () => 3 }));
vi.mock("../../lib/booking", () => ({ syncMentorDays: () => 2 }));
vi.mock("../../lib/event-reports", () => ({ generateEventReports: () => 1 }));
vi.mock("../../lib/booking-mail", () => ({ sendBookingMail: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function request(token: string) {
  return new Request("https://techfest.test/api/cron/operations", {
    headers: { authorization: "Bearer " + token },
  });
}

it("requires a configured bearer token before accessing the database", async () => {
  vi.stubEnv("CRON_SECRET", "");
  expect((await GET(request("test"))).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "test");
  expect((await GET(request("wrong"))).status).toBe(401);
  expect(rows).not.toHaveBeenCalled();
  expect(sendBookingMail).not.toHaveBeenCalled();
});

it.each([
  [true, 0, 200],
  [false, 0, 503],
  [true, 1, 503],
] as const)("reports job counts with configured=%s and failed=%i", async (configured, failed, status) => {
  vi.stubEnv("CRON_SECRET", "test");
  const mail = { configured, failed, sent: 0 };
  vi.mocked(sendBookingMail).mockResolvedValue(mail);
  const response = await GET(request("test"));
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ closed: 3, slots: 2, reports: 1, mail });
  expect(sendBookingMail).toHaveBeenCalledOnce();
});
