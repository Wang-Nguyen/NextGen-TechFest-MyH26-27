import { cookies } from "next/headers";
import { verificationMode } from "./mail";
import { participantCookieName, participantForSession } from "./store";

export async function currentParticipant() {
  const session = (await cookies()).get(participantCookieName)?.value;
  return participantForSession(session, verificationMode());
}
