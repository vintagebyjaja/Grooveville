/* Groove Future theme provider. Runs before first paint; never changes app state. */
(function () {
  "use strict";
  const root = document.documentElement, key = "grooveville.theme";
  let theme = "dark";
  try { if (localStorage.getItem(key) === "light") theme = "light"; } catch (_) {}
  root.dataset.gfTheme = theme;
  // Migration pause remains active independently of Cloudflare hosting.
  const paused = true;
  if (paused) root.dataset.gfPaused = "true";
  const icons = {
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 15.3A9 9 0 0 1 8.7 3.2 9 9 0 1 0 20.8 15.3Z"/></svg>'
  };
  function paint() {
    root.dataset.gfTheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#F5F7FA" : "#0C0C0E";
    document.querySelectorAll(".gf-theme-toggle button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.theme === theme)));
  }
  function setTheme(value) {
    if (value !== "light" && value !== "dark") return;
    theme = value;
    try { localStorage.setItem(key, value); } catch (_) {}
    paint();
  }
  function redirectPaused() {
    if (!paused) return;
    if (/^#(?:reads|guide)(?:[/?]|$)/.test(location.hash)) location.replace("#home");
    else if (/^#(?:live(?:[/?]|$)|tv(?:[/?]|$)|music(?:[/?]|$)|song\/|artist\/|album\/|playlist\/|charts(?:[/?]|$)|songrate(?:[/?]|$)|b-music(?:[/?]|$)|b-ent\/(?:live|tv|music|artists|radio)(?:[/?]|$))/.test(location.hash)) location.replace("#b-ent");
  }
  if (paused) { try { sessionStorage.removeItem("gvSound"); } catch (_) {} redirectPaused(); window.addEventListener("hashchange", redirectPaused, true); }
  window.GrooveFuture = { setTheme, getTheme: () => theme, paused };
  function install() {
    const nav = document.querySelector(".nav .wrap");
    if (nav && !nav.querySelector(".gf-theme-toggle")) {
      const toggle = document.createElement("div"); toggle.className = "gf-theme-toggle"; toggle.setAttribute("role", "group"); toggle.setAttribute("aria-label", "Color theme");
      for (const [value, label] of [["light", "Groove Daydream (light theme)"], ["dark", "Groove After Dark (dark theme)"]]) {
        const b = document.createElement("button"); b.type = "button"; b.dataset.theme = value; b.title = label; b.setAttribute("aria-label", label); b.innerHTML = icons[value]; b.addEventListener("click", () => setTheme(value)); toggle.append(b);
      }
      nav.append(toggle);
    }
    paint();
  }
  document.addEventListener("DOMContentLoaded", install, { once: true });
  window.addEventListener("storage", e => { if (e.key === key) { theme = e.newValue === "light" ? "light" : "dark"; paint(); } });
})();
