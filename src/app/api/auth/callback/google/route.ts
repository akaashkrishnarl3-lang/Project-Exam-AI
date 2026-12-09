import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { setSessionCookie, signToken } from "@/lib/auth";
import {
  exchangeCodeAndVerifyGoogleProfile,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_PATH,
  resolveOrCreateGoogleUser,
  verifyOAuthStateCookie,
} from "@/lib/google-oauth";

function buildErrorRedirect(origin: string, mode: "login" | "signup", message: string) {
  const errorUrl = new URL(`/${mode}`, origin);
  errorUrl.searchParams.set("error", message);
  const response = NextResponse.redirect(errorUrl);
  response.cookies.delete({
    name: GOOGLE_OAUTH_STATE_COOKIE,
    path: OAUTH_STATE_COOKIE_PATH,
  });
  return response;
}

export async function GET(req: Request) {
  const config = getGoogleOAuthConfig(req);
  const url = new URL(req.url);
  const returnedError = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");

  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const verifiedState = verifyOAuthStateCookie(stateCookie, returnedState);
  const redirectMode = verifiedState?.mode || "login";

  if (returnedError) {
    const userMessage =
      returnedError === "access_denied"
        ? "Google sign-in was cancelled before completion."
        : "Google authentication could not be completed. Please try again.";
    return buildErrorRedirect(config.origin, redirectMode, userMessage);
  }

  if (!config.isConfigured) {
    return buildErrorRedirect(
      config.origin,
      redirectMode,
      "Google authentication is not configured on the server."
    );
  }

  if (!verifiedState || !code) {
    return buildErrorRedirect(
      config.origin,
      redirectMode,
      "Invalid or expired Google sign-in session. Please try again."
    );
  }

  try {
    const profile = await exchangeCodeAndVerifyGoogleProfile({
      code,
      codeVerifier: verifiedState.codeVerifier,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      redirectUri: config.redirectUri,
    });

    const user = await resolveOrCreateGoogleUser(profile);

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const dashboardUrl = new URL("/dashboard", config.origin);
    const response = NextResponse.redirect(dashboardUrl);
    response.cookies.delete({
      name: GOOGLE_OAUTH_STATE_COOKIE,
      path: OAUTH_STATE_COOKIE_PATH,
    });
    setSessionCookie(response, token);

    return response;
  } catch (err: unknown) {
    const safeDetail = err instanceof Error ? err.message : "OAuth callback failed";
    console.error("Google OAuth callback error:", safeDetail);

    const publicMessage = safeDetail.includes("verified Google email")
      ? "A verified Google email address is required to sign in."
      : "Unable to verify your Google account. Please try again or use email and password.";

    return buildErrorRedirect(config.origin, redirectMode, publicMessage);
  }
}
