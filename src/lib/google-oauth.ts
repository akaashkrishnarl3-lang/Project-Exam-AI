import crypto from "crypto";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "./auth";
import { prisma } from "./prisma";

export const GOOGLE_OAUTH_STATE_COOKIE = "prepai_oauth_state";
export const OAUTH_STATE_COOKIE_PATH = "/api/auth";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export type OAuthAuthMode = "login" | "signup";

export interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  mode: OAuthAuthMode;
}

export interface VerifiedGoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl: string | null;
}

interface GoogleIdTokenClaims {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  exp?: number;
  name?: string;
  picture?: string;
}

/**
 * Resolves the canonical origin of the current request while respecting reverse proxies.
 */
export function resolveAppOrigin(req: Request): string {
  const configuredOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim();
  if (configuredOrigin) {
    return configuredOrigin.replace(/\/+$/, "");
  }

  const reqUrl = new URL(req.url);
  const forwardedHost = req.headers.get("x-forwarded-host");
  const host = forwardedHost || req.headers.get("host");
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
    reqUrl.protocol.replace(":", "") ||
    "http";

  if (host) {
    return `${proto}://${host}`.replace(/\/+$/, "");
  }

  return reqUrl.origin;
}

/**
 * Reads Google OAuth configuration from server environment variables.
 */
export function getGoogleOAuthConfig(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const origin = resolveAppOrigin(req);
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() || `${origin}/api/auth/callback/google`;

  return {
    clientId,
    clientSecret,
    redirectUri,
    origin,
    isConfigured: Boolean(clientId && clientSecret),
  };
}

/**
 * Generates PKCE verifier/challenge and CSRF state signed into a short-lived JWT cookie.
 */
export function createGoogleAuthorizationSession(mode: OAuthAuthMode) {
  const state = crypto.randomBytes(32).toString("hex");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const stateToken = jwt.sign(
    { state, codeVerifier, mode } satisfies OAuthStatePayload,
    getJwtSecret(),
    { expiresIn: "10m" }
  );

  return { state, codeChallenge, stateToken };
}

/**
 * Builds the official Google OAuth 2.0 authorization URL using minimal identity scopes.
 */
export function buildGoogleAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

/**
 * Verifies the signed OAuth state cookie and performs constant-time comparison on `state`.
 */
export function verifyOAuthStateCookie(
  cookieValue: string | undefined,
  returnedState: string | null
): OAuthStatePayload | null {
  if (!cookieValue || !returnedState) return null;

  try {
    const payload = jwt.verify(cookieValue, getJwtSecret()) as OAuthStatePayload;
    if (!payload.state || !payload.codeVerifier) return null;

    const expectedBuf = Buffer.from(payload.state, "utf8");
    const actualBuf = Buffer.from(returnedState, "utf8");
    if (expectedBuf.length !== actualBuf.length) return null;
    if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;

    return {
      state: payload.state,
      codeVerifier: payload.codeVerifier,
      mode: payload.mode === "signup" ? "signup" : "login",
    };
  } catch {
    return null;
  }
}

/**
 * Safely decodes the JWT payload of a Google ID token received directly from Google's TLS token endpoint
 * and validates its issuer, audience, and expiration claims.
 */
function parseAndValidateIdTokenClaims(
  idToken: string,
  expectedClientId: string
): GoogleIdTokenClaims {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid Google ID token structure.");
  }

  const claims = JSON.parse(
    Buffer.from(parts[1], "base64url").toString("utf8")
  ) as GoogleIdTokenClaims;

  const validIssuers = new Set(["https://accounts.google.com", "accounts.google.com"]);
  if (!claims.iss || !validIssuers.has(claims.iss)) {
    throw new Error("Invalid Google ID token issuer.");
  }

  if (claims.aud !== expectedClientId) {
    throw new Error("Google ID token audience mismatch.");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!claims.exp || claims.exp <= nowSeconds) {
    throw new Error("Google ID token has expired.");
  }

  if (!claims.sub) {
    throw new Error("Google ID token missing subject identifier.");
  }

  return claims;
}

/**
 * Exchanges the authorization code for tokens and verifies the user's identity server-side with Google.
 */
export async function exchangeCodeAndVerifyGoogleProfile(params: {
  code: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<VerifiedGoogleProfile> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: "authorization_code",
    code_verifier: params.codeVerifier,
  });

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    throw new Error("Failed to exchange Google authorization code.");
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    id_token?: string;
  };

  if (!tokenData.access_token || !tokenData.id_token) {
    throw new Error("Google token response was incomplete.");
  }

  const idClaims = parseAndValidateIdTokenClaims(tokenData.id_token, params.clientId);

  const userInfoRes = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
    cache: "no-store",
  });

  if (!userInfoRes.ok) {
    throw new Error("Failed to retrieve verified Google profile.");
  }

  const userInfo = (await userInfoRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (!userInfo.sub || userInfo.sub !== idClaims.sub) {
    throw new Error("Google account identity verification failed.");
  }

  const email = (userInfo.email || idClaims.email || "").toLowerCase().trim();
  const emailVerified = Boolean(userInfo.email_verified && idClaims.email_verified !== false);

  if (!email || !emailVerified) {
    throw new Error("A verified Google email address is required to sign in.");
  }

  const name =
    (userInfo.name || idClaims.name || email.split("@")[0] || "Student").trim();

  return {
    googleId: userInfo.sub,
    email,
    emailVerified: true,
    name,
    avatarUrl: userInfo.picture || idClaims.picture || null,
  };
}

/**
 * Resolves an existing user (by googleId or verified email linking) or creates a new PrepAI user
 * without duplicating accounts.
 */
export async function resolveOrCreateGoogleUser(profile: VerifiedGoogleProfile) {
  if (!profile.emailVerified) {
    throw new Error("Cannot authenticate or link an unverified Google email.");
  }

  const normalizedEmail = profile.email.toLowerCase().trim();

  // 1. Existing Google user matched by Google provider ID (`sub`)
  const byGoogleId = await prisma.user.findUnique({
    where: { googleId: profile.googleId },
  });

  if (byGoogleId) {
    return prisma.user.update({
      where: { id: byGoogleId.id },
      data: {
        emailVerified: true,
        ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
      },
    });
  }

  // 2. Existing password/credential user matched by verified email -> secure account linking
  const byEmail = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (byEmail) {
    return prisma.user.update({
      where: { id: byEmail.id },
      data: {
        googleId: profile.googleId,
        emailVerified: true,
        avatarUrl: byEmail.avatarUrl || profile.avatarUrl,
        authProvider: byEmail.passwordHash ? "linked" : "google",
      },
    });
  }

  // 3. New Google user -> initialize profile without password
  return prisma.user.create({
    data: {
      name: profile.name,
      email: normalizedEmail,
      passwordHash: null,
      googleId: profile.googleId,
      avatarUrl: profile.avatarUrl,
      authProvider: "google",
      emailVerified: true,
      studyHours: 2.0,
    },
  });
}
