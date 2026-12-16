import { createRemoteJWKSet, jwtVerify } from "jose";

// Who may start the background jobs:
// 1. GitHub Actions in this repository, proven with GitHub's signed OIDC token (no secret to set up), or
// 2. anyone holding CRON_SECRET (for other cron services).
const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";
export const CRON_AUDIENCE = "four40-cron";
const jwks = createRemoteJWKSet(new URL(`${GITHUB_ISSUER}/.well-known/jwks`));

export async function cronAuthorized(authHeader: string | null, key: string | null): Promise<boolean> {
  const given = authHeader?.replace(/^Bearer\s+/i, "") ?? key ?? "";
  if (!given) return false;
  const secret = process.env.CRON_SECRET;
  if (secret && given === secret) return true;
  try {
    const { payload } = await jwtVerify(given, jwks, { issuer: GITHUB_ISSUER, audience: CRON_AUDIENCE });
    const repo = (process.env.CRON_GITHUB_REPO || "teamtekorb/four40").toLowerCase();
    return String(payload.repository ?? "").toLowerCase() === repo && payload.ref === "refs/heads/main";
  } catch {
    return false;
  }
}
