import { cookies } from "next/headers";
import { verificationMode } from "./mail";
import { legacyParticipantCookieName, participantCookieName, participantForSession } from "./store";

export async function currentParticipant() {
  const jar = await cookies();
  const session = (jar.get(participantCookieName) ?? jar.get(legacyParticipantCookieName))?.value;
  return participantForSession(session, verificationMode());
}
