/**
 * Where may the chat page be shown inside another page (the website bubble's frame)?
 *
 * core accepts our own chat page for every publishable key (CHAT_PAGE_HOSTS), so the website
 * list is enforced here instead, by the browser: Content-Security-Policy frame-ancestors with
 * exactly the key's allowed websites (from GET /v1/widget/config). Someone who copies a
 * company's bubble code onto another website gets an empty frame.
 */

/** Only real host names reach the header (core validates them too; this is defence in depth). */
const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;

/** "frame-ancestors http://shop.com:* https://shop.com:*" - any port, http or https. */
export function frameAncestors(domains: string[]): string {
  const hosts = domains.map((domain) => domain.trim().toLowerCase()).filter((d) => HOST.test(d));
  if (hosts.length === 0) return "frame-ancestors 'none'";
  const sources = hosts.flatMap((host) => [`http://${host}:*`, `https://${host}:*`]);
  return `frame-ancestors ${sources.join(" ")}`;
}

/** The plain chat link is a page of its own: nobody may frame it. */
export const NO_FRAMES = "frame-ancestors 'none'";

/** The key's websites, from core (asked as our own chat page). [] when core says no or is down. */
export async function allowedDomains(
  key: string,
  origin: string,
  coreApiUrl: string,
): Promise<string[]> {
  if (!key.startsWith("pk_")) return [];
  try {
    const response = await fetch(`${coreApiUrl}/v1/widget/config`, {
      headers: { "X-Publishable-Key": key, Origin: origin },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { allowed_domains?: unknown };
    return Array.isArray(body.allowed_domains)
      ? body.allowed_domains.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}
