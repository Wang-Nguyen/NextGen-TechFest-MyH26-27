import { cookies } from "next/headers";
import { verificationMode } from "./mail";
import { legacyParticipantCookieName, participantCookieName, participantForSession } from "./store";
import type { Registration } from "./registration";

export function participantProfileComplete(participant: Registration) {
  return Boolean(participant.firstName && participant.lastName && participant.birthDate && participant.phone);
}

export async function currentParticipant() {
  const jar = await cookies();
  const session = (jar.get(participantCookieName) ?? jar.get(legacyParticipantCookieName))?.value;
  return participantForSession(session, verificationMode());
}
