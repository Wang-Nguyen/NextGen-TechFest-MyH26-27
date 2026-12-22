"use server";
import { profileReady, setupPath } from "@/lib/phone-verification";


import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { endStaffSession } from "@/lib/admin-operations";
import { adminPath } from "@/lib/admin-path";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { accessContextFromFields, accessDestination } from "@/lib/access-context";
import { appUrl, verificationMode } from "@/lib/mail";
import {
  adminCookieName, endAdminSession, endParticipantSession, legacyParticipantCookieName,
  participantCookieName, participantForSession, sessionDuration, startParticipantSession,
} from "@/lib/store";

export async function signOut() {
  if (!isAdminNetworkAllowed(await headers())) redirect(adminPath);
  const jar = await cookies();
  endStaffSession(jar.get(adminCookieName)?.value);
  endAdminSession(jar.get(adminCookieName)?.value);
  jar.set(adminCookieName, "", { path: adminPath, maxAge: 0 });
  redirect(adminPath);
}

async function setParticipantSession(email: string, mode: ReturnType<typeof verificationMode>, proof: Parameters<typeof startParticipantSession>[2]) {
  const jar = await cookies();
  const token = startParticipantSession(email, mode, proof);
  if (!token) return false;
  endParticipantSession(jar.get(participantCookieName)?.value);
  endParticipantSession(jar.get(legacyParticipantCookieName)?.value);
  jar.set(legacyParticipantCookieName, "", { path: "/tai-khoan", maxAge: 0 });
  jar.set(participantCookieName, token, {
    httpOnly: true, sameSite: "lax", secure: appUrl().protocol === "https:", path: "/", maxAge: sessionDuration / 1000,
  });
  return true;
}

export async function continueRegistration(form: FormData) {
  const context = accessContextFromFields(form);
  const mode = verificationMode();
  const jar = await cookies();
  const sessionToken = (jar.get(participantCookieName) ?? jar.get(legacyParticipantCookieName))?.value;
  const participant = participantForSession(sessionToken, mode);
  if (!context || !participant || !sessionToken) redirect("/dang-nhap");
  if (!profileReady(participant.email)) redirect(setupPath(context));
  if (!await setParticipantSession(participant.email, mode, { sessionToken })) redirect("/dang-nhap");
  redirect(accessDestination(context));
}

export async function signOutParticipant() {
  const jar = await cookies();
  endParticipantSession(jar.get(participantCookieName)?.value);
  endParticipantSession(jar.get(legacyParticipantCookieName)?.value);
  jar.set(legacyParticipantCookieName, "", { path: "/tai-khoan", maxAge: 0 });
  jar.set(participantCookieName, "", { path: "/", maxAge: 0 });
  redirect("/dang-nhap");
}
