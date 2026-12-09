import { afterEach, describe, expect, it, vi } from "vitest";
import { latestSignupBirthDate, normalizePhone, readRegistration, signupAgeRequirement } from "../../lib/registration";

function signup(fields: Record<string, string> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    lastName: "Lê", firstName: "An", birthDate: "2000-01-01", phone: "0901234567", email: "an@student.vhu.edu.vn",
    ...fields,
  })) form.set(key, value);
  return readRegistration(form, { signup: true });
}

describe("account registration", () => {
  afterEach(() => vi.useRealTimers());

  it.each([["Nguyễn", "Văn An"], ["Nguyễn", "An"], ["Lê", "Minh"], ["Võ", "Hoàng"], ["Vũ", "Anh"]])(
    "accepts %s %s and a school email", (lastName, firstName) => {
      const { data, errors } = signup({ lastName, firstName, email: "An@Student.VHU.EDU.VN" });
      expect(errors).toEqual({});
      expect(data.email).toBe("an@student.vhu.edu.vn");
    },
  );

  it("normalizes decomposed Unicode and rejects digits and punctuation in names", () => {
    expect(signup({ lastName: "Lê".normalize("NFD") }).data.lastName).toBe("Lê");
    expect(signup({ lastName: "L3", firstName: "An!" }).errors).toHaveProperty("lastName");
    expect(signup({ firstName: "An!" }).errors).toHaveProperty("firstName");
  });

  it.each(["an..le@vhu.edu.vn", "an@-vhu.edu.vn", "an@vhu", "an@@vhu.edu.vn"])("rejects malformed email %s", email => {
    expect(signup({ email }).errors).toHaveProperty("email");
  });

  it.each(["0901234567", "901234567", "+84901234567", "+84 (90) 123-45.67"])("normalizes %s to +84", phone => {
    expect(normalizePhone(phone)).toBe("+84901234567");
    expect(signup({ phone })).toMatchObject({ data: { phone: "+84901234567" }, errors: {} });
  });

  it.each(["0101234567", "+65901234567", "+840901234567", "09012345678", "090123456X"])("rejects invalid mobile %s", phone => {
    expect(signup({ phone }).errors).toHaveProperty("phone");
  });

  it("admits someone on their 18th birthday in Vietnam", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T17:00:00Z"));
    expect(signup({ birthDate: "2008-12-09" }).errors).toEqual({});
    expect(signup({ birthDate: "2008-12-10" }).errors.birthDate).toBe(signupAgeRequirement);
  });

  it.each([["2028-02-29", "2010-02-28"], ["2026-02-28", "2008-02-28"], ["2026-03-01", "2008-03-01"]])(
    "calculates a valid cutoff for %s", (today, cutoff) => {
      expect(latestSignupBirthDate(today)).toBe(cutoff);
    },
  );
});
