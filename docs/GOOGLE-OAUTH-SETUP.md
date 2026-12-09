# Google OAuth 2.0 Configuration Guide for PrepAI

PrepAI integrates **Google Sign-In (OAuth 2.0 + OIDC + PKCE)** directly into its server-side JWT session architecture (`src/lib/google-oauth.ts`, `src/app/api/auth/google/route.ts`, `src/app/api/auth/callback/google/route.ts`).

The exact OAuth callback route in this application is:

```text
/api/auth/callback/google
```

---

## 1. Create or Select a Google Cloud Project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project selector in the top navigation bar and select **New Project** (or choose an existing project).
3. Name your project (e.g., `PrepAI-Auth`) and click **Create**.

---

## 2. Configure the OAuth Consent Screen

1. In the left sidebar, go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding / Audience**).
2. Choose **External** (for general student accounts) or **Internal** (if restricted to a Google Workspace domain) and click **Create**.
3. Fill in the required fields:
   - **App name:** `PrepAI`
   - **User support email:** your support/developer email
   - **Authorized domains:** your production domain (e.g., `prepai.example.com`)
   - **Developer contact information:** your email
4. Under **Scopes**, ensure only basic identity scopes are added (matching what PrepAI requests):
   - `openid`
   - `.../auth/userinfo.email` (`email`)
   - `.../auth/userinfo.profile` (`profile`)
5. If your app is still in **Testing** publishing status, add test Google email addresses under **Test users**, or publish the app when ready for all users.

---

## 3. Create OAuth 2.0 Client ID Credentials

1. Navigate to **APIs & Services → Credentials** (or **Google Auth Platform → Clients**).
2. Click **Create Credentials → OAuth client ID**.
3. Select **Web application** as the Application type.
4. Set a name such as `PrepAI Web Client`.
5. Under **Authorized JavaScript origins**, add:
   - **Local development:** `http://localhost:3000`
   - **Production:** `https://your-production-domain.com`
6. Under **Authorized redirect URIs**, add the exact PrepAI callback URL:
   - **Local development:**
     ```text
     http://localhost:3000/api/auth/callback/google
     ```
   - **Production (HTTPS required):**
     ```text
     https://your-production-domain.com/api/auth/callback/google
     ```
7. Click **Create**, then copy the generated **Client ID** and **Client Secret**.

---

## 4. Configure Environment Variables

Add the credentials to `.env` (never commit `.env` or hardcode secrets in source files; `.env.example` documents the variable names):

```env
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Optional overrides (defaults dynamically to <request-origin>/api/auth/callback/google):
NEXT_PUBLIC_APP_URL=http://localhost:3000
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback/google
```

For production deployments, set:
- `NODE_ENV=production` (enables `Secure` flag on HTTP-only session & OAuth state cookies)
- `JWT_SECRET` to a strong cryptographically random secret
- `NEXT_PUBLIC_APP_URL=https://your-production-domain.com`
- `GOOGLE_REDIRECT_URI=https://your-production-domain.com/api/auth/callback/google`

---

## 5. Local Testing Checklist

1. Ensure dependencies and Prisma client are synced:
   ```bash
   npx prisma db push
   npx prisma generate
   npm run dev
   ```
2. Visit `http://localhost:3000/login` and click **Continue with Google** (or `/signup` → **Sign up with Google**).
3. Authenticate with a Google account:
   - **New Google User:** Creates a `User` record with `authProvider: "google"`, `emailVerified: true`, `passwordHash: null`, `googleId`, and `avatarUrl`, sets the `prepai_session` HTTP-only JWT cookie, and redirects to `/dashboard`.
   - **Existing Google User:** Matches `googleId` and redirects to `/dashboard`.
   - **Existing Email/Password User with Verified Google Email:** Securely links `googleId`, sets `authProvider: "linked"`, preserves all subjects/quizzes/data, and redirects to `/dashboard`.
   - **Cancelled / Invalid State:** Redirects back to `/login` or `/signup` with a safe user-facing error banner and no partial DB records created.
