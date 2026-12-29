/*
 * Nexora.AI website chat bubble.
 *
 * A company pastes ONE line into its website:
 *
 *   <script src="https://<widget host>/widget.js" data-key="pk_..." async></script>
 *
 * Optional: data-color="#4F46E5" (button colour), data-position="left" (default: right).
 * A round button appears in the corner; it opens the company's chat page
 * (/c/<key>?embed=1 on the widget host) in a small panel. Nothing else on the page is touched
 * (one <style> with "nexora-" names for the robot's gentle float and blink and the hover
 * ripple; no motion when the visitor's device asks for less).
 *
 * Decision 0019: the button shows the company's logo when they chose "Upload a picture" in
 * Branding, and the Nexora.ai mascot otherwise (also while loading, or when anything fails).
 * Without data-color it takes the Branding colour. Both come from /api/launcher on the
 * widget host.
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
  var chosenColor = script.getAttribute("data-color"); // the pasted code wins
  var color = chosenColor || "#4F46E5";
  var side = script.getAttribute("data-position") === "left" ? "left" : "right";
  var chatUrl = host + "/c/" + encodeURIComponent(key) + "?embed=1";

  // A small robot head: white shell, dark visor, warm eyes, antenna (Nexora's mascot)
  var CHAT_ICON =
    '<svg class="nexora-robot" width="40" height="40" viewBox="0 0 64 64" aria-hidden="true">' +
    '<line x1="32" y1="6" x2="32" y2="14" stroke="#E2E8F0" stroke-width="3" stroke-linecap="round"/>' +
    '<circle class="nexora-antenna" cx="32" cy="6" r="4" fill="#FBBF24"/>' +
    '<rect x="5" y="27" width="7" height="16" rx="3.5" fill="#F97316"/>' +
    '<rect x="52" y="27" width="7" height="16" rx="3.5" fill="#F97316"/>' +
    '<rect x="9" y="13" width="46" height="40" rx="17" fill="#FFFFFF"/>' +
    '<rect x="9" y="41" width="46" height="12" rx="6" fill="#E2E8F0" opacity="0.7"/>' +
    '<rect x="15" y="20" width="34" height="23" rx="11" fill="#0B1120" stroke="#F97316" stroke-width="1.5"/>' +
    '<g class="nexora-eyes">' +
    '<circle cx="25" cy="31.5" r="4.5" fill="#F97316" stroke="#FDE68A" stroke-width="1"/>' +
    '<circle cx="39" cy="31.5" r="4.5" fill="#F97316" stroke="#FDE68A" stroke-width="1"/>' +
    '<circle cx="23.8" cy="30.2" r="1.4" fill="#FFFBEB"/>' +
    '<circle cx="37.8" cy="30.2" r="1.4" fill="#FFFBEB"/>' +
    "</g></svg>";
  var MOTION =
    "@keyframes nexora-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}" +
    "@keyframes nexora-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(0.1)}}" +
    "@keyframes nexora-glow{0%,100%{opacity:1}50%{opacity:0.45}}" +
    ".nexora-robot{animation:nexora-float 3.2s ease-in-out infinite}" +
    ".nexora-robot .nexora-eyes{transform-origin:32px 31.5px;animation:nexora-blink 4.5s infinite}" +
    ".nexora-robot .nexora-antenna{animation:nexora-glow 2s ease-in-out infinite}" +
    // The hover ripple: a ring in the button's colour spreading out (decision 0019)
    "@keyframes nexora-ripple{0%{transform:scale(1);opacity:0.55}100%{transform:scale(1.55);opacity:0}}" +
    ".nexora-launcher::before{content:'';position:absolute;inset:-3px;border-radius:50%;" +
    "border:3px solid var(--nexora-color);opacity:0;pointer-events:none}" +
    ".nexora-launcher:hover::before,.nexora-launcher:focus-visible::before{animation:nexora-ripple 1.3s ease-out infinite}" +
    ".nexora-logo{width:100%;height:100%;border-radius:50%;object-fit:cover;background:#fff;display:block}" +
    "@media (prefers-reduced-motion:reduce){.nexora-robot,.nexora-robot *,.nexora-launcher::before{animation:none!important}}";
  var CLOSE_ICON =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  function style(element, rules) {
    for (var name in rules) element.style[name] = rules[name];
  }

  // What the closed button shows: the mascot until the company's logo has loaded
  var launcherIcon = CHAT_ICON;

  var button = document.createElement("button");
  button.type = "button";
  button.className = "nexora-launcher";
  button.setAttribute("aria-label", "Open chat");
  button.setAttribute("aria-expanded", "false");
  button.innerHTML = launcherIcon;
  style(button, {
    position: "fixed",
    bottom: "20px",
    width: "64px",
    height: "64px",
    borderRadius: "50%",
    border: "3px solid #fff",
    backgroundColor: color, // any CSS colour from data-color
    backgroundImage: "linear-gradient(145deg, rgba(255,255,255,0.22), rgba(0,0,0,0.14))",
    color: "#fff",
    cursor: "pointer",
    padding: "0",
    boxShadow: "0 8px 24px rgba(0,0,0,0.28)",
    zIndex: "2147483647",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  });
  button.style[side] = "20px";
  button.style.setProperty("--nexora-color", color);

  function setColor(value) {
    color = value;
    button.style.backgroundColor = value;
    button.style.setProperty("--nexora-color", value);
  }

  var panel = document.createElement("div");
  style(panel, {
    position: "fixed",
    bottom: "96px",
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
    button.innerHTML = launcherIcon;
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

  // The company's branding for the button (decision 0019). Any failure keeps the mascot.
  function showLogo(url) {
    var image = new Image();
    image.onload = function () {
      var logo = document.createElement("img");
      logo.className = "nexora-logo";
      logo.alt = "";
      logo.src = url;
      var holder = document.createElement("span");
      holder.appendChild(logo);
      launcherIcon = holder.innerHTML;
      // (no overflow:hidden: the ripple ring grows outside the button)
      if (panel.style.display === "none") button.innerHTML = launcherIcon;
    };
    image.src = url;
  }
  function loadBranding() {
    if (!window.fetch) return;
    window
      .fetch(host + "/api/launcher?key=" + encodeURIComponent(key))
      .then(function (response) {
        return response.ok ? response.json() : null;
      })
      .then(function (launcher) {
        if (!launcher) return;
        if (!chosenColor && /^#[0-9a-fA-F]{6}$/.test(launcher.color || "")) {
          setColor(launcher.color);
        }
        if (launcher.avatar === "logo" && typeof launcher.logo_url === "string") {
          if (/^https?:\/\//.test(launcher.logo_url)) showLogo(launcher.logo_url);
        }
      })
      .catch(function () {});
  }

  function mount() {
    var motion = document.createElement("style");
    motion.textContent = MOTION;
    document.head.appendChild(motion);
    document.body.appendChild(panel);
    document.body.appendChild(button);
    loadBranding();
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
