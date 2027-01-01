import { SignJWT, jwtVerify } from "jose";
import { RECOVERY_MAX_AGE } from "./cookies";

const audience = "simplify:password-recovery";
function signingKey() {
  const key = process.env.RECOVERY_SIGNING_KEY?.trim();
  if (!key || key.length < 43) throw new Error("Recovery unavailable");
  return new TextEncoder().encode(key);
}

export async function recoveryProof(user: string, session: string) {
  return new SignJWT({ sid: session })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user).setAudience(audience).setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + RECOVERY_MAX_AGE)
    .sign(signingKey());
}

export async function validRecovery(token: string, user: string, session: unknown) {
  if (!session || typeof session !== "string") return false;
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      algorithms: ["HS256"], audience, subject: user, requiredClaims: ["exp", "sid"],
    });
    return payload.sid === session;
  } catch {
    return false;
  }
}
