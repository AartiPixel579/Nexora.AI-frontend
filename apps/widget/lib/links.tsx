/**
 * Web addresses in the chatbot's answers become clickable (decision 0025). Chat-service only
 * lets through addresses that are in the company's knowledge; here only http(s) addresses
 * turn into links (never javascript: or data:), they open in a new tab and the website gets
 * no information about the chat page (noopener noreferrer). Everything else stays plain text
 * - nothing is ever inserted as HTML.
 *
 *   "[Open Studio](https://a.example)"  -> a link with the words "Open Studio"
 *   "https://a.example/page."           -> a link to https://a.example/page (the "." stays text)
 */
import type { ReactNode } from "react";

// A Markdown link, or a bare web address
const LINK = /\[([^\]\n]{1,300})\]\((https?:\/\/[^\s)<>]+)\)|(https?:\/\/[^\s<>()[\]"']+)/g;
const TRAILING = /[.,;:!?]+$/;

export function withLinks(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const start = match.index ?? 0;
    const [, words, markdownAddress, found] = match;
    // A sentence mark right after a bare address is not part of it
    const after = found ? (found.match(TRAILING)?.[0] ?? "") : "";
    const bare = found ? found.slice(0, found.length - after.length) : undefined;
    const whole = bare ?? match[0];
    const address = markdownAddress ?? bare;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      isWebAddress(address) ? (
        <a
          key={`${start}-${address}`}
          href={address}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="break-all underline"
        >
          {words ?? address}
        </a>
      ) : (
        (words ?? whole)
      ),
    );
    if (after) parts.push(after);
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function isWebAddress(address: string | undefined | null): address is string {
  if (!address) return false;
  try {
    const url = new URL(address);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
