/**
 * How a company puts its chatbot on the web (manager's request, with the widget app):
 *
 * - Chat link:    <widget>/c/<publishable key>   (share it, a button, a QR code, a redirect)
 * - Website code: one <script> line that adds a chat bubble to any website (widget.js)
 *
 * Only possible right after a publishable key is created or rotated: the backend keeps only a
 * fingerprint of the key, so the full key (and these links) cannot be shown again later.
 */

/** The widget app's address, e.g. http://localhost:3001 (NEXT_PUBLIC_WIDGET_URL). */
export const WIDGET_URL = (process.env.NEXT_PUBLIC_WIDGET_URL ?? "http://localhost:3001").replace(
  /\/+$/,
  "",
);

export function chatLink(key: string, base: string = WIDGET_URL): string {
  return `${base}/c/${encodeURIComponent(key)}`;
}

export function websiteCode(key: string, base: string = WIDGET_URL): string {
  return `<script src="${base}/widget.js" data-key="${key}" async></script>`;
}
