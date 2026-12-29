# 0019: The chat button shows the company's logo, with a hover ripple

- **Status:** Accepted (Aarti, 2026-12-29). BRD decision 6 / `#widget`.
- **Backend:** decision 0039 (avatar); no backend change here.

## Decision

1. **New route `GET /api/launcher?key=pk_…` on the widget host.**
   - It returns only `{ avatar, logo_url, color }`, taken from core's widget config.
   - It asks core with the widget host's own address, like `/api/widget-config`.
   - It is open to every website (`Access-Control-Allow-Origin: *`), because `widget.js` runs on the
     company's site. It holds only public branding, the same as the chat page for that key.
   - It is cached for 5 minutes. The logo link from core lasts longer than that.
   - Only a well-formed `pk_` key is passed to core. A colour that is not `#RRGGBB` is dropped.
2. **What the button shows (`widget.js`).**
   - It shows the Nexora.ai mascot at once, so nothing waits or jumps.
   - It then shows the company's logo (round, on white) when Branding says "Upload a picture" and the
     image loads.
   - The mascot stays when the company chose the mascot, when the call fails, or when the image fails.
   - Closing the chat brings back the same picture.
3. **Button colour.** `data-color` in the pasted code wins. Without it, the button takes the Branding
   colour; without either, it keeps the old default.
4. **Hover ripple.** On hover and keyboard focus, a ring in the button's colour spreads out. There is
   no motion when the device asks for less.
5. **Tests.**
   - The route: fields, CORS, caching, old settings without avatar, bad key, core refusal or down.
   - `widget.js` loaded in the test browser: logo, mascot fallbacks, colour, ripple CSS.
