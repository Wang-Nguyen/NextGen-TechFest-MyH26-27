import { describe, expect, it } from "vitest";
import { readTeamRegistration, type TeamRegistration } from "../../lib/team-registration";

const team: TeamRegistration = { format: "team", min: 2, max: 2 };
const captain = { name: "Lê An", email: "an@vhu.edu.vn" };

function teamForm(fields: Record<string, string> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    "team-size": "2", "team-name": "TechFest", "team-email": captain.email, "team-phone": "0901234567",
    "member-0-studentId": "SV001", "member-0-className": "K27", "member-0-school": "Đại học Văn Hiến", "member-0-phone": "901234567",
    "member-1-name": "Võ Anh", "member-1-email": "anh@student.vhu.edu.vn", "member-1-studentId": "SV002",
    "member-1-className": "K27", "member-1-school": "Đại học Văn Hiến", "member-1-phone": "+84 90 765 43 21",
    ...fields,
  })) form.set(key, value);
  return form;
}

describe("team registration", () => {
  it("normalizes the phones of the team, captain and members", () => {
    const result = readTeamRegistration(team, teamForm(), captain);
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) return;
    expect(result.answers.map(({ answer }) => answer)).toEqual(expect.arrayContaining([
      "+84901234567", expect.stringContaining("+84901234567"), expect.stringContaining("+84907654321"),
    ]));
  });

  it.each(["team-phone", "member-0-phone", "member-1-phone"])("rejects an invalid mobile in %s", field => {
    expect(readTeamRegistration(team, teamForm({ [field]: "+84101234567" }), captain)).toMatchObject({ ok: false, field });
  });

  it("rejects a duplicate student ID at the same school even with a different email", () => {
    const form = teamForm({ "member-1-studentId": "sv001", "member-1-school": "ĐẠI HỌC  VĂN HIẾN".normalize("NFD") });
    expect(readTeamRegistration(team, form, captain)).toMatchObject({ ok: false, field: "member-1-studentId" });
  });

  it("allows identical student IDs from different schools", () => {
    const form = teamForm({ "member-1-studentId": "sv001", "member-1-school": "Trường THPT A" });
    expect(readTeamRegistration(team, form, captain)).toMatchObject({ ok: true });
  });

  it("rejects duplicate emails even with different student IDs", () => {
    const form = teamForm({ "member-1-email": "AN@VHU.EDU.VN" });
    expect(readTeamRegistration(team, form, captain)).toMatchObject({ ok: false, field: "member-1-email" });
  });
});
