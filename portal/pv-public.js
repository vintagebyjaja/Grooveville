/* Shared Groove Future public landing pages: live portal data, real links and existing actions. */
(function () {
  const E = PV.e;
  const arrow = '<span class="gf-arrow" aria-hidden="true">→</span>';
  function title(kind, fallback) {
    if (kind === "events") return '<span class="gf-headline-line">THE</span><span class="gf-chrome">GROOVE</span><span class="gf-headline-line">EXPERIENCE</span>';
    if (kind === "rentals") return '<span class="gf-chrome">RENTALS</span>';
    return E(fallback);
  }
  function cards(items) {
    if (!items || !items.length) return "";
    return '<nav class="gf-cardbar" aria-label="Explore this section">' + items.map(([icon, label, detail, dest]) => {
      const inside = PV.ic(icon) + '<span><b>' + E(label) + '</b><small>' + E(detail) + '</small></span>' + arrow;
      return dest.startsWith("#") ? '<a class="gf-linkcard" href="' + E(dest) + '">' + inside + '</a>'
        : '<button type="button" class="gf-linkcard" data-act="pv-public-browse" data-target="' + E(dest) + '">' + inside + '</button>';
    }).join("") + '</nav>';
  }
  PV.publicLanding = ({ kind, section, title: heading, intro, actions, browse, cards: links, content }) =>
    '<div class="pv pv-public pv-public-' + E(kind) + '"><section class="pv-public-hero"><div class="pv-public-copy"><div class="pvkick">' + E(section) + '</div><h1>' + title(kind, heading) + '</h1><p>' + E(intro) + '</p><div class="pvrow">' + PV.publicJump(browse) + actions + '</div></div></section>' +
    cards(links) + '<div class="pv-public-content">' + content + '</div></div>';
  PV.publicJump = label => '<button type="button" class="pvbtn pk lg" data-act="pv-public-browse">' + E(label) + ' <span aria-hidden="true">→</span></button>';
  PV.acts["pv-public-browse"] = t => {
    const target = document.getElementById(t?.dataset?.target || "pv-public-browse");
    if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
  };
  PV.publicSection = (heading, body, browse = false, id = "") =>
    '<section class="pv-public-section"' + (browse || id ? ' id="' + E(id || "pv-public-browse") + '" tabindex="-1"' : '') + '><h2>' + E(heading) + '</h2>' + body + '</section>';
  PV.publicInfo = items => '<div class="pvgrid pvg2">' + items.map(([icon, heading, copy]) => '<div class="pvpanel"><div class="pv-public-icon">' + PV.ic(icon) + '</div><h3>' + E(heading) + '</h3><p>' + E(copy) + '</p></div>').join("") + '</div>';
})();
