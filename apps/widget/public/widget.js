/*
 * Nexora.AI website chat bubble.
 *
 * A company pastes ONE line into its website:
 *
 *   <script src="https://<widget host>/widget.js" data-key="pk_..." async></script>
 *
 * Optional: data-color="#4F46E5" (button colour), data-position="left" (default: right).
 * A round chat button appears in the corner; it opens the company's chat page
 * (/c/<key>?embed=1 on the widget host) in a small panel. Nothing else on the page is touched.
 */
(function () {
  "use strict";

  var script =
    document.currentScript ||
    (function () {
      var found = document.querySelectorAll("script[data-key][src*='widget.js']");
      return found[found.length - 1];
    })();
  if (!script || window.__nexoraChatLoaded) return;
  var key = script.getAttribute("data-key");
  if (!key || key.indexOf("pk_") !== 0) {
    console.warn('Nexora.AI chat: add data-key="pk_..." (a publishable key) to the script tag.');
    return;
  }
  window.__nexoraChatLoaded = true;

  var host = new URL(script.src, window.location.href).origin;
  var color = script.getAttribute("data-color") || "#4F46E5";
  var side = script.getAttribute("data-position") === "left" ? "left" : "right";
  var chatUrl = host + "/c/" + encodeURIComponent(key) + "?embed=1";

  var CHAT_ICON =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var CLOSE_ICON =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  function style(element, rules) {
    for (var name in rules) element.style[name] = rules[name];
  }

  var button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", "Open chat");
  button.setAttribute("aria-expanded", "false");
  button.innerHTML = CHAT_ICON;
  style(button, {
    position: "fixed",
    bottom: "20px",
    width: "56px",
    height: "56px",
    borderRadius: "50%",
    border: "none",
    background: color,
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 6px 20px rgba(0,0,0,0.25)",
    zIndex: "2147483647",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  });
  button.style[side] = "20px";

  var panel = document.createElement("div");
  style(panel, {
    position: "fixed",
    bottom: "88px",
    width: "380px",
    height: "600px",
    maxWidth: "calc(100vw - 24px)",
    maxHeight: "calc(100vh - 110px)",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow: "0 12px 40px rgba(0,0,0,0.25)",
    zIndex: "2147483647",
    display: "none",
    background: "#fff",
  });
  panel.style[side] = "20px";

  var frame = null; // created on the first open, so the page loads nothing until then

  function open() {
    if (!frame) {
      frame = document.createElement("iframe");
      frame.src = chatUrl;
      frame.title = "Chat";
      frame.setAttribute("allow", "clipboard-write");
      style(frame, { width: "100%", height: "100%", border: "0" });
      panel.appendChild(frame);
    }
    panel.style.display = "block";
    button.innerHTML = CLOSE_ICON;
    button.setAttribute("aria-label", "Close chat");
    button.setAttribute("aria-expanded", "true");
  }

  function close() {
    panel.style.display = "none";
    button.innerHTML = CHAT_ICON;
    button.setAttribute("aria-label", "Open chat");
    button.setAttribute("aria-expanded", "false");
  }

  button.addEventListener("click", function () {
    if (panel.style.display === "none") open();
    else close();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && panel.style.display !== "none") close();
  });

  function mount() {
    document.body.appendChild(panel);
    document.body.appendChild(button);
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
