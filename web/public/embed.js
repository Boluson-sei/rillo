/* Rillo pay button. Usage:
   <script src="https://YOUR-RILLO-SITE/embed.js" data-link="1" async></script>
   Optional: data-label="Pay with Rillo" data-theme="light|dark" */
(function () {
  var s = document.currentScript;
  if (!s) return;
  var origin = new URL(s.src).origin;
  var id = s.getAttribute("data-link");
  var shop = s.getAttribute("data-shop");
  var href = id ? origin + "/l/" + encodeURIComponent(id) : shop ? origin + "/@" + encodeURIComponent(shop) : origin;
  var dark = s.getAttribute("data-theme") === "dark";
  var a = document.createElement("a");
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("aria-label", "Pay with Rillo (opens a new tab)");
  a.style.cssText =
    "display:inline-flex;align-items:center;gap:10px;height:48px;padding:0 22px 0 16px;border-radius:999px;" +
    "font:500 16px/1 system-ui,-apple-system,Segoe UI,sans-serif;text-decoration:none;" +
    (dark ? "background:#f5f8f9;color:#0f1d24;" : "background:#0f1d24;color:#f5f8f9;");
  a.innerHTML =
    '<svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true"><defs><linearGradient id="rillo-g" x1="2" y1="4" x2="30" y2="28" gradientUnits="userSpaceOnUse"><stop stop-color="#5CD6EA"/><stop offset="1" stop-color="#8A93FF"/></linearGradient></defs><g stroke="url(#rillo-g)" stroke-width="3" stroke-linecap="round"><path d="M3.5 6.5C12 6.5 13 16 21.5 16"/><path d="M3.5 16H21.5" opacity=".75"/><path d="M3.5 25.5C12 25.5 13 16 21.5 16"/></g><circle cx="25.5" cy="16" r="4" fill="url(#rillo-g)"/></svg>';
  a.appendChild(document.createTextNode(s.getAttribute("data-label") || "Pay with Rillo"));
  s.parentNode.insertBefore(a, s.nextSibling);
})();
