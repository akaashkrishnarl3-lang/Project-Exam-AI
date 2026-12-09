import { NextResponse } from "next/server";
import {
  buildGoogleAuthorizeUrl,
  createGoogleAuthorizationSession,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_PATH,
  OAuthAuthMode,
} from "@/lib/google-oauth";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const modeParam = url.searchParams.get("mode");
  const mode: OAuthAuthMode = modeParam === "signup" ? "signup" : "login";

  const config = getGoogleOAuthConfig(req);
  if (!config.isConfigured) {
    const fallbackUrl = new URL(`/${mode}`, config.origin);
    fallbackUrl.searchParams.set(
      "error",
      "Google authentication is not configured yet. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET or use email and password."
    );
    return NextResponse.redirect(fallbackUrl);
  }

  const { state, codeChallenge, stateToken } = createGoogleAuthorizationSession(mode);
  const authorizeUrl = buildGoogleAuthorizeUrl({
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    state,
    codeChallenge,
  });

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, stateToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: OAUTH_STATE_COOKIE_PATH,
    maxAge: 10 * 60, // 10 minutes
  });

  return response;
}
