/**
 * Where to go after logging in: the "next" page from the URL, but only a path on this
 * site (never "https://other-site" or "//other-site", which would send the user away).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/";
  }
  return next;
}
