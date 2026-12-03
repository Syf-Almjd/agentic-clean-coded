import { SignJWT } from "jose";
import type { TokenIssuer } from "../application/ports.js";

export function jwtTokens(secret: string): TokenIssuer {
  const key = new TextEncoder().encode(secret);
  return {
    issue: (user) => new SignJWT({ email: user.email }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("1h").sign(key),
  };
}
