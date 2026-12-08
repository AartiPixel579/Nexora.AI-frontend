# 0002 - Dashboard login, onboarding and branding (F02)

Status: accepted
Date: 2026-12-08

## Context

The backend (B10) returns an access token (JWT, 15 minutes) and a refresh token (7 days)
in the JSON body. Whatever page code can read, a malicious script (XSS) could steal; the
refresh token is the valuable one, because it gives new access tokens for a week.

## Decision

1. **Refresh token in an httpOnly cookie, set by our own Next.js server.** Small server
   routes `/api/auth/register`, `/login`, `/refresh` and `/logout` call core-service, put the
   refresh token into the cookie `nexora_refresh` and give the browser only the rest.
   Cookie: `HttpOnly`, `SameSite=Strict`, `Path=/api/auth` (sent nowhere else), 7 days,
   `Secure` when the request came over https.
2. **Access token in memory only** (not localStorage). After a reload the app asks
   `/api/auth/refresh`. Backend calls go through `authFetch`: on `401` it refreshes once
   and repeats the call. Parallel refreshes share one request, because the backend replaces
   the refresh token on every use.
3. **CSRF:** the `/api/auth/*` routes accept a POST only when its `Origin` is this app's own
   address; `SameSite=Strict` is the second layer.
4. **Logout** revokes the refresh token at the backend (renewing the access token first
   if it has expired) and always deletes the cookie, even if the backend is not reachable.
5. **Server-side calls to core-service** pass URL, method, headers and body separately:
   Next.js's server `fetch` loses the body of a `Request` object.
6. **Onboarding** right after sign-up: 1. branding (name, logo, colours, chatbot name,
   welcome message, tagline) with a live preview of the widget, 2. languages. Everything can
   be changed later under Settings > Branding; "Skip for now" is allowed.
7. **Saving settings** sends `expected_version`; a `409` shows "someone else changed these
   settings" with a reload button. Only owners and admins can edit; other roles see the
   page read-only (the backend enforces this as well).
8. **Logo upload** uses B12's pattern: ask for a pre-signed link (type and size are signed),
   `PUT` the file straight to file storage, then save `logo_object_key`.
9. **No forms library** (plain React state; the backend validates and its field errors are
   shown at each field). **Tests:** Vitest + Testing Library with jsdom, fetch replaced by a
   small fake backend (`test/fetch-mock.ts`), no extra mocking library.

## Consequences

- The browser uploads the logo directly to file storage, so in production the storage
  bucket must allow `PUT` from the dashboard's domain (CORS). Local SeaweedFS already allows it.
- Feature switches (voice, forms, hand-off, learning) and crawl limits are not in F02;
  they come with the screens of those features.
- If the dashboard and the backend ever share one domain, the backend could set the cookie
  itself; until then our server routes do it.
