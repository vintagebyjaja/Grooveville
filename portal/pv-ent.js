/* Grooveville Entertainment: public events, guest checkout, tickets, door check-in and the host dashboard. */
(function () {
const E = PV.e, $m = PV.$;
const img = (k, alt) => k ? '<img src="/api/p/img/' + E(k) + '" alt="' + E(alt || "") + '" loading="lazy">' : '<div class="pvph0">' + PV.ic("music") + '</div>';
const ORIGIN = () => location.origin;
const evUrl = (slug) => ORIGIN() + "/entertainment/events/" + slug;
const ESTAT = { draft: ["Draft", ""], submitted: ["Waiting for approval", "warn"], approved: ["Approved", "tl"], rejected: ["Changes requested", "bad"], published: ["On sale", "ok"], sales_closed: ["Sales closed", ""], completed: ["Completed", ""], canceled: ["Canceled", "bad"] };
const VIS = { public: "Public", unlisted: "Unlisted (link only)", private: "Private (invite link)", password: "Password protected" };
const ARR = { flat: "Option A · Flat rental", share: "Option B · Revenue share", ticketing: "Independent event ticketing", owned: "Grooveville event" };
const SET = { sales_active: ["Sales active", ""], disputed: ["Under review", "bad"], pending_reconciliation: ["Reconciling payments", "warn"], awaiting_approval: ["Awaiting Grooveville approval", "warn"], approved: ["Approved", "tl"], partially_paid: ["Partially paid", "tl"], paid: ["Paid", "ok"], adjusted: ["Adjusted", "tl"] };
PV.ent = { ESTAT, SET, ARR, VIS };
const entHero = (title, sub, kick = "Grooveville Entertainment") => ({
  kick, title, sub, art: '<div class="pv-ent-art"></div>'
});
const pubShell = (hero, body) => PV.shell({ sec: "ENTERTAINMENT", hero }, body);
const when = s => PV.dt(s);
/* ---------- public listing ---------- */
const eventCard = e => '<a class="pvcardx" href="#e/' + E(e.slug) + '"><div class="pvcimg">' + img(e.flyer, e.title) + '</div><div class="pvcb"><small class="pvlbl">' + E(when(e.start)) + '</small><b>' + E(e.title) + '</b><small>' + E(e.venue || "") + '</small><small>' + E(e.organization?.name || e.host.name) + (e.organization ? '' : ' ' + PV.badge(e.host)) + '</small><span class="pvprice">' + (e.status === "sales_closed" ? "Sales closed" : e.from == null ? "" : e.from === 0 ? "Free" : "From " + $m(e.from)) + '</span></div></a>';
function eventShowcase(events) {
  const flyers = events.filter(event => event.flyer).slice(0, 8);
  if (!flyers.length) {
    return '<img class="pv-event-art" src="/media/events-poster-art.webp" alt="" width="1920" height="640" fetchpriority="high">';
  }
  return '<ul class="pv-event-flyers" aria-label="Upcoming event flyers">' + flyers.map(event =>
    '<li><a href="#e/' + E(event.slug) + '">' + img(event.flyer, "") + '<span>' + E(event.title) + '</span></a></li>'
  ).join("") + '</ul>';
}
PV.views.events = async () => {
  const result = await PV.api("events").catch(() => null);
  const events = result?.events || [];
  const slugs = [...new Set(events.filter(e => e.host?.verified).map(e => e.host.slug))].slice(0, 6);
  const profiles = await Promise.allSettled(slugs.map(slug => PV.api("hostpage?slug=" + encodeURIComponent(slug))));
  const hosts = profiles.flatMap(p => p.status === "fulfilled" && p.value.host?.verified ? [p.value.host] : []);
  const eventsBody = events.length ? '<div class="pvcards">' + events.map(eventCard).join("") + '</div>'
    : '<p class="pvempty">' + (!result ? "Event listings are temporarily unavailable." : result.closed ? "Ticketing opens soon." : "No public events are currently listed.") + '</p>';
  const hostBody = hosts.length ? '<div class="pvcards">' + hosts.map(h =>
    '<a class="pvcardx" href="#h/' + E(h.slug) + '"><div class="pvcb"><b>' + E(h.name) + ' ' + PV.badge(h) + '</b></div></a>'
  ).join("") + '</div>' : '<p class="pvempty">No verified hosts with upcoming public events are currently featured.</p>';
  const hosting = '<a class="pvbtn lg" href="#host">' + (PV.me.signedIn ? "Host dashboard" : "Host an event") + '</a>' +
    (PV.me.signedIn ? "" : '<button class="pvbtn lg" data-act="pv-host-signin">Host sign in</button>');
  return PV.publicLanding({
    kind: "events",
    section: "Grooveville Events",
    title: "The experience starts here.",
    intro: "Discover events, find verified hosts, and get tickets. Bring your own event to life with Grooveville Entertainment.",
    browse: "Explore events",
    showcase: eventShowcase(events),
    actions: hosting,
    content: PV.publicSection("Upcoming events", '<p><a class="pvbtn" href="#my-tickets">My tickets</a></p>' + eventsBody, true) +
      PV.publicSection("Featured hosts", hostBody) +
      PV.publicInfo([
        ["ticket", "Secure ticketing", "Buy tickets as a guest. Keep your digital ticket and show its QR code at the door."],
        ["users", "Create your event", "Use Grooveville ticketing for your own event or book a Grooveville venue. Manage sales and check-in from the host dashboard."],
      ]) + PV.publicSection("Host access", '<div class="pvrow">' + hosting + '</div>'),
  });
};
PV.acts["pv-host-signin"] = () => PV.signin("in", () => PV.go("#host"));
PV.views.ent = async () => {
  const j = await PV.api("events");
  if (j.closed) return pubShell(entHero("Grooveville Entertainment", "Events, tickets and verified hosts. Opening soon."), '<div class="pvbanner tl">Ticketing opens soon. Hosts can already set up a profile.</div><div class="pvrow" style="margin-top:16px"><a class="pvbtn pk" href="#host">Become a host</a></div>');
  const L = j.events || [];
  return pubShell(entHero("Upcoming events", "Tickets for events by Grooveville and Peach Verified hosts."), (L.length ? '<div class="pvcards">' + L.map(eventCard).join("") + '</div>' : '<div class="pvempty">No public events right now. Check back soon.</div>') +
    '<div class="pvpanel" style="margin-top:26px"><div class="pvph"><div><h3>Host with Grooveville</h3><p class="muted">Create events, sell tickets, check guests in at the door, and get settled after the show.</p></div><a class="pvbtn pk" href="#host">Become a host</a></div></div>');
};
/* ---------- event page + checkout ---------- */
const PW = {};
PV.views.event = async ({ parts, qs }) => {
  const slug = parts[1] || "", k = qs.get("k") || "", invite = qs.get("invite") || "";
  if (qs.get("cancel")) { try { await PV.api("order/cancel", { o: qs.get("cancel") }) } catch (e) { } PV.toast("Checkout canceled. Your tickets were released."); history.replaceState(null, "", "#e/" + slug + (invite ? "?invite=" + encodeURIComponent(invite) : k ? "?k=" + encodeURIComponent(k) : "")) }
  const j = await PV.api("event?slug=" + encodeURIComponent(slug) + (k ? "&k=" + encodeURIComponent(k) : "") + (invite ? "&invite=" + encodeURIComponent(invite) : "") + (PW[slug] ? "&pw=" + encodeURIComponent(PW[slug]) : ""));
  if (j.locked === "private") return pubShell(null, '<div class="pvpanel" style="max-width:560px"><h3>Private event</h3><p class="muted">This event is invite-only. Use the invite link the host sent you.</p></div>');
  if (j.locked === "password") return pubShell(null, '<form class="pvpanel" style="max-width:560px" onsubmit="return false"><h3>' + E(j.title) + '</h3><p class="muted" style="margin:6px 0 14px">This event is password protected.</p><label class="pvf"><span>Event password</span><input class="pvin" type="password" id="pvevpw" autocomplete="off"></label><button class="pvbtn pk" style="margin-top:12px" data-act="pv-evpw" data-slug="' + E(slug) + '">Continue</button>' + (PW[slug] ? '<p class="pvnote" style="color:#f7beb8;margin-top:8px">That password didn’t work.</p>' : '') + '</form>');
  const e = j.event, buyerRate = e.buyerProcessingBps || 0;
  const buyerFee = amount => Math.floor((amount * buyerRate + 5000) / 10000);
  const onsale = e.tickets.some(t => t.onSale && t.remaining > 0) && e.salesOpen;
  PV.after = root => { const f = root.querySelector("#pvco"); if (!f) return; const upd = () => { let sub = 0, n = 0; f.querySelectorAll("[data-tt]").forEach(s => { const t = e.tickets.find(x => x.id === s.dataset.tt), q = +s.value; sub += q * t.price_cents; n += q }); const pd = f._promo; let disc = 0; if (pd && pd.valid) disc = pd.kind === "pct" ? Math.min(sub, Math.floor(sub * Math.min(10000, pd.value) / 10000)) : Math.min(sub, pd.value);
      const fee = buyerFee(sub - disc);
      f._expectedTotal = sub - disc + fee;
      root.querySelector("#pvcot").innerHTML = '<div><span>' + n + ' ticket' + (n === 1 ? "" : "s") + '</span><span class="pvmoney">' + $m(sub) + '</span></div>' + (disc ? '<div><span>Promo ' + E(f._promoCode) + '</span><span class="pvmoney">−' + $m(disc) + '</span></div>' : '') + (fee ? '<div><span>Processing fee (3.5%)</span><span class="pvmoney">' + $m(fee) + '</span></div>' : '') + '<div class="tot"><span>Total</span><span>' + $m(f._expectedTotal) + '</span></div>';
      const at = root.querySelector("#pvatt"); if (at && at._n !== n) { at._n = n; const cur = [...at.querySelectorAll("input")].map(i => i.value); at.innerHTML = n > 1 ? '<p class="pvnote">Guest names (optional; shown on each ticket)</p>' + Array.from({ length: Math.min(n, 20) }, (_, i) => '<input class="pvin" name="att" placeholder="Guest ' + (i + 1) + '" value="' + E(cur[i] || "") + '" maxlength="80">').join("") : "" } };
    f.addEventListener("change", upd); f.addEventListener("input", ev => { if (ev.target.name !== "att") upd() }); f._upd = upd; upd() };
  const tix = e.tickets.map(t => '<div class="pvtt"><div><b>' + E(t.name) + '</b><small>' + (t.price_cents ? $m(t.price_cents + buyerFee(t.price_cents)) + (buyerRate ? " incl. processing" : "") : "Free") + (t.remaining <= 0 ? " · Sold out" : t.remaining <= 10 ? " · " + t.remaining + " left" : "") + (!t.onSale && t.sales_start && t.sales_start > e.now ? " · on sale " + when(t.sales_start) : "") + '</small></div>' + (t.onSale && t.remaining > 0 ? '<select class="pvin pvqty" data-tt="' + E(t.id) + '" aria-label="' + E(t.name) + ' quantity">' + Array.from({ length: Math.min(t.max_per_order || 10, t.remaining) + 1 }, (_, i) => '<option>' + i + '</option>').join("") + '</select>' : '<span class="pvpill">' + (t.remaining <= 0 ? "Sold out" : "Not on sale") + '</span>') + '</div>').join("");
  const box = onsale ? '<form id="pvco" class="pvform" onsubmit="return false">' + tix + '<div class="pvrow"><input class="pvin" id="pvpromo" placeholder="Promo code" style="flex:1" maxlength="30"><button class="pvbtn sm" data-act="pv-promo" data-slug="' + E(slug) + '">Apply</button></div><div class="pvcalc" id="pvcot"></div><label class="pvf"><span>Your name</span><input class="pvin" name="name" autocomplete="name" value="' + E(PV.me.signedIn ? PV.fullName(PV.me.profile) : "") + '"></label><label class="pvf"><span>Email for your tickets</span><input class="pvin" type="email" name="email" autocomplete="email" value="' + E(PV.me.email || "") + '"></label><div id="pvatt" class="pvform"></div><button class="pvbtn pk lg block" data-act="pv-checkout" data-slug="' + E(slug) + '" data-k="' + E(k) + '" data-invite="' + E(invite) + '" data-buyer-bps="' + E(buyerRate) + '">Get tickets</button><p class="pvnote">No account needed. Card payments are handled by Stripe; tickets with QR codes are emailed and shown right after payment. The final total is confirmed on the next screen. ' + (j.stripe === "test" ? '<b>Test mode: no real charges.</b>' : '') + '</p></form>'
    : '<div class="pvbanner">' + (e.status === "sales_closed" || e.status === "completed" ? "Ticket sales are closed." : !e.salesOpen && e.sales_open && e.sales_open > e.now ? "Tickets go on sale " + when(e.sales_open) + "." : e.tickets.length ? "Sold out." : "Tickets aren’t available yet.") + '</div>' + tix;
  const v = e.venue, h = e.host, org = e.organization;
  return pubShell(null, (j.preview ? '<div class="pvbanner tl">Preview: only you and Grooveville can see this page until it’s published.</div>' : '') + '<div class="pvevent"><div><div class="pvflyer">' + img(e.flyer, e.title) + '</div><div class="pvpanel" style="margin-top:18px"><h3>About this event</h3><p style="white-space:pre-wrap;color:var(--pv-text);margin-top:8px">' + E(e.description) + '</p>' +
    '<div class="pvgrid pvg2" style="margin-top:16px">' + [["cal", "When", when(e.start) + " – " + when(e.end)], ["pin", "Where", (v.name || "") + (v.address ? " · " + v.address : "")], e.age ? ["user", "Ages", e.age] : null, e.refund_policy ? ["shield", "Refunds", e.refund_policy] : null, e.contact ? ["chat", "Questions", e.contact] : null].filter(Boolean).map(([i, a, b]) => '<div class="pvli">' + PV.ic(i) + '<div><b>' + a + '</b><small>' + E(b) + '</small></div></div>').join("") + '</div></div>' +
    (org ? '<p class="pvnote" style="margin-top:16px">Presented by <a href="#o/' + E(org.slug) + '">' + E(org.name) + '</a></p>' : '') +
    (h ? '<a class="pvpanel pvhostc" href="#h/' + E(h.slug) + '" style="margin-top:18px;display:flex;gap:14px;align-items:center;text-decoration:none"><span class="pvav lg">' + (h.photo ? img(h.photo, h.name) : E(h.name[0] || "G")) + '</span><div><small class="pvlbl">Hosted by</small><b style="font-size:18px">' + E(h.name) + ' ' + PV.badge(h) + '</b>' + (h.verified ? '<small class="muted">' + (h.official ? "Official Grooveville account" : "Grooveville Peach Verified host") + '</small>' : '') + '</div></a>' : '') + '</div>' +
    '<div class="pvtix"><div class="pvpanel glass"><div class="pvlbl">' + E(when(e.start)) + '</div><h1 style="font-size:30px;margin:6px 0 4px">' + E(e.title) + '</h1><p class="muted" style="margin-bottom:16px">' + E(v.name || "") + '</p>' + box + '</div><div class="pvrow" style="margin-top:12px"><button class="pvbtn sm" data-act="pv-share" data-url="' + E(invite ? location.origin + "/events/invite/" + encodeURIComponent(invite) : evUrl(e.slug)) + '" data-title="' + E(e.title) + '">' + PV.ic("link") + 'Share</button></div></div></div>');
};
PV.acts["pv-evpw"] = t => { PW[t.dataset.slug] = document.getElementById("pvevpw").value; PV.refresh() };
PV.acts["pv-promo"] = async t => { const f = document.getElementById("pvco"), code = document.getElementById("pvpromo").value.trim(); if (!code) return; const j = await PV.api("promo/check", { slug: t.dataset.slug, code }); f._promo = j; f._promoCode = code.toUpperCase(); PV.toast(j.valid ? "Promo applied" : "That code isn’t valid"); if (!j.valid) f._promo = null; f._upd() };
PV.acts["pv-checkout"] = async t => { const f = document.getElementById("pvco"), F = new FormData(f), items = [...f.querySelectorAll("[data-tt]")].map(s => ({ type: s.dataset.tt, qty: +s.value })).filter(x => x.qty > 0);
  if (!items.length) throw new Error("Choose at least one ticket");
  const j = await PV.api("checkout", { slug: t.dataset.slug, k: t.dataset.k, invite: t.dataset.invite, pw: PW[t.dataset.slug] || "", items, buyerProcessingBps: Number(t.dataset.buyerBps || 0), expectedTotal: f._expectedTotal, promo: f._promo && f._promo.valid ? f._promoCode : "", name: F.get("name"), email: F.get("email"), attendees: F.getAll("att") });
  if (j.free) location.hash = "#order/" + j.order + "." + j.token; else location.href = j.url };
PV.acts["pv-share"] = async t => { const url = t.dataset.url; if (navigator.share) { try { await navigator.share({ title: t.dataset.title, url }); return } catch (e) { if (e.name === "AbortError") return } } try { await navigator.clipboard.writeText(url); PV.toast("Link copied") } catch (e) { prompt("Copy this link", url) } };
/* ---------- host profile (public) ---------- */
PV.views.hostpage = async ({ parts }) => {
  const j = await PV.api("hostpage?" + (parts[0] === "o" ? "org=" : "slug=") + encodeURIComponent(parts[1] || ""));
  const h = j.host, org = j.organization, so = h.socials || {};
  const card = L => L.length ? '<div class="pvcards">' + L.map(e => '<a class="pvcardx" href="#e/' + E(e.slug) + '"><div class="pvcimg">' + img(e.flyer, e.title) + '</div><div class="pvcb"><small class="pvlbl">' + E(when(e.start)) + '</small><b>' + E(e.title) + '</b><small>' + E(e.venue || "") + '</small></div></a>').join("") + '</div>' : '<p class="muted">None yet.</p>';
  if (org) {
    const accent = /^#[0-9a-f]{6}$/i.test(org.accent) ? org.accent : "#f1ae8a";
    return pubShell(null, '<div class="pvpanel pvhosthead pv-org-brand" style="--pv-org-accent:' + accent + '"><span class="pvav xl">' + (org.photo ? img(org.photo, org.name) : E(org.name[0])) + '</span><div><h1>' + E(org.name) + '</h1><p>Organization by <a href="#h/' + E(h.slug) + '">' + E(h.name) + '</a></p></div></div>' +
      (org.bio ? '<p class="pv-org-bio">' + E(org.bio) + '</p>' : '') +
      '<h3 style="margin:26px 0 14px">Upcoming events</h3>' + card(j.upcoming) + '<h3 style="margin:26px 0 14px">Past events</h3>' + card(j.past));
  }
  return pubShell(null, '<div class="pvpanel glass pvhosthead"><span class="pvav xl">' + (h.photo ? img(h.photo, h.name) : E(h.name[0] || "G")) + '</span><div><div class="pvlbl">' + (h.official ? "Official Grooveville account" : h.verified ? "Grooveville Peach Verified host" : "Host") + '</div><h1 style="font-size:34px;margin:4px 0">' + E(h.name) + ' ' + PV.badge(h, true) + '</h1>' + (h.location ? '<p class="muted">' + PV.ic("pin") + E(h.location) + '</p>' : '') + '<div class="pvrow" style="margin-top:10px">' + Object.entries(so).map(([k, v]) => '<a class="pvbtn sm" href="' + E(v) + '" target="_blank" rel="noopener noreferrer nofollow">' + E(k === "x" ? "X" : k[0].toUpperCase() + k.slice(1)) + ' ↗</a>').join("") + '<button class="pvbtn sm" data-act="pv-share" data-url="' + E(ORIGIN() + "/entertainment/hosts/" + h.slug) + '" data-title="' + E(h.name) + '">' + PV.ic("link") + 'Share</button></div></div></div>' +
    (h.bio ? '<div class="pvpanel" style="margin-top:18px"><h3>About</h3><p style="white-space:pre-wrap;color:var(--pv-text);margin-top:8px">' + E(h.bio) + '</p></div>' : '') +
    (j.organizations?.length ? '<h3 style="margin:26px 0 14px">Organizations</h3><div class="pvrow">' + j.organizations.map(o => '<a class="pvbtn" href="#o/' + E(o.slug) + '">' + E(o.name) + '</a>').join("") + '</div>' : '') +
    '<h3 style="margin:26px 0 14px">Upcoming events</h3>' + card(j.upcoming) + '<h3 style="margin:26px 0 14px">Past events</h3>' + card(j.past) +
    (j.gallery.length ? '<h3 style="margin:26px 0 14px">Gallery</h3><div class="pvcards" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">' + j.gallery.map(g => '<figure class="pvcardx" style="margin:0"><div class="pvcimg">' + img(g.key, g.caption) + '</div>' + (g.caption ? '<figcaption class="pvcb"><small>' + E(g.caption) + '</small></figcaption>' : '') + '</figure>').join("") + '</div>' : ''));
};
/* ---------- order + tickets ---------- */
let pollN = 0;
PV.views.order = async ({ parts, qs }) => {
  const o = parts[1] || "", j = await PV.api("order?o=" + encodeURIComponent(o)), d = j.order, e = j.event;
  if (d.status === "pending" && pollN < 15) { pollN++; setTimeout(() => { if (location.hash.startsWith("#order/" + o)) PV.refresh() }, 3000) } else pollN = 0;
  const head = '<div class="pvpanel glass noprint"><div class="pvph"><div><div class="pvlbl">Order ' + E(d.id) + '</div><h2 style="margin:4px 0">' + E(e.title) + '</h2><p class="muted">' + E(when(e.start)) + ' · ' + E(e.venue || "") + (e.address ? " · " + E(e.address) : "") + '</p></div><span class="pvpill ' + (d.status === "paid" ? "ok" : d.status === "pending" ? "warn" : "bad") + '">' + E({ paid: "Confirmed", pending: "Confirming payment…", partially_refunded: "Partially refunded", refunded: "Refunded", expired: "Expired", canceled: "Canceled", disputed: "Under review" }[d.status] || d.status) + '</span></div>' +
    '<p class="pvnote">' + d.qty + ' ticket' + (d.qty === 1 ? "" : "s") + ' · ' + $m(d.total_cents) + (d.processing_cents ? " (includes " + $m(d.processing_cents) + " processing)" : "") + (d.discount_cents ? " (saved " + $m(d.discount_cents) + ")" : "") + (d.refunded_cents ? " · refunded " + $m(d.refunded_cents) : "") + ' · sent to ' + E(d.email) + '</p>' + (j.tickets.length ? '<div class="pvrow" style="margin-top:12px"><button class="pvbtn" data-act="pv-ticket-pdf" data-order="' + E(o) + '">' + PV.ic("down") + 'Save tickets as PDF</button><a class="pvbtn" href="#e/' + E(e.slug) + '">Event page</a><a class="pvbtn" href="#my-tickets">My tickets</a><a class="pvbtn" href="#my-tickets?event=' + E(e.slug) + '">Who’s going</a></div>' : '') + '</div>';
  const T = j.tickets.map(t => '<div class="pvticket"><div class="qr">' + (t.status === "valid" ? GVQR.svg(ORIGIN() + "/#t/" + t.token, { label: "Ticket QR code " + t.code }) : '<div style="aspect-ratio:1;display:grid;place-items:center;color:#a33;font-weight:800">VOID</div>') + '</div><div><div class="pvlbl">' + E(t.type || "Ticket") + '</div><h3 style="margin:4px 0">' + E(e.title) + '</h3><p>' + E(when(e.start)) + '</p><p class="muted">' + E(e.venue || "") + '</p><p style="margin-top:10px"><b>' + E(t.attendee || d.name) + '</b></p><p class="pvcode">' + E(t.code) + '</p>' + (t.status !== "valid" ? '<span class="pvpill bad">' + E(t.status) + '</span>' : t.checked_in_at ? '<span class="pvpill">Checked in ' + PV.dt(t.checked_in_at) + '</span>' : '<p class="pvnote">Show this QR code at the door. Each ticket admits one person once.</p>') + '</div></div>').join("");
  return pubShell(null, head + '<div style="height:18px"></div>' + (d.status === "pending" ? '<div class="pvempty">Waiting for Stripe to confirm your payment. This page updates by itself.</div>' : T || '<div class="pvempty">No tickets on this order.</div>'));
};
PV.acts["pv-ticket-pdf"] = async button => {
  const j = await PV.api("order?o=" + encodeURIComponent(button.dataset.order));
  const { PDFDocument, StandardFonts, rgb } = await PV.esign.pdflib();
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const ticket of j.tickets) {
    const page = pdf.addPage([432, 576]);
    const line = (text, y, size) => {
      const value = PV.esign.ansi(text);
      const width = font.widthOfTextAtSize(value, size);
      page.drawText(value, { x: 34, y, size: Math.min(size, size * 364 / (width || 1)), font });
    };
    line("GROOVEVILLE ENTERTAINMENT", 533, 14);
    line(j.event.title, 490, 24);
    line(when(j.event.start), 455, 14);
    line([j.event.venue, j.event.address].filter(Boolean).join(" · "), 434, 12);
    line(ticket.type || "Ticket", 397, 14);
    line(ticket.attendee || j.order.name, 375, 14);
    if (ticket.status === "valid") {
      const matrix = GVQR.encode(ORIGIN() + "/#t/" + ticket.token), cell = 234 / matrix.length;
      const x = (432 - matrix.length * cell) / 2;
      matrix.forEach((row, iy) => row.forEach((dark, ix) => {
        if (dark) page.drawRectangle({ x: x + ix * cell, y: 335 - (iy + 1) * cell, width: cell, height: cell, color: rgb(0, 0, 0) });
      }));
    } else line("VOID", 220, 32);
    line(ticket.code, 60, 16);
  }
  const file = new Blob([await pdf.save()], { type: "application/pdf" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "Grooveville-tickets-" + j.order.id + ".pdf";
  link.textContent = "Open or download PDF";
  link.className = "pvbtn";
  button.replaceWith(link);
  link.addEventListener("click", () => setTimeout(() => URL.revokeObjectURL(link.href), 60000), { once: true });
  link.click();
};

PV.views.wallet = async ({ qs }) => {
  const key = qs.get("key"), event = qs.get("event");
  const endpoint = "ticket-account/";
  if (key) return pubShell(null, '<div class="pvpanel"><h2>Open your ticket wallet</h2><button class="pvbtn pk" data-act="pv-wallet-verify" data-key="' + E(key) + '">Continue to my tickets</button><p><a href="#my-tickets">Request a new sign-in link</a></p></div>');
  let wallet;
  try { wallet = await PV.api(endpoint + "wallet"); }
  catch (error) {
    if (error.status !== 401) throw error;
    return pubShell(null, '<div class="pvpanel"><h2>My tickets</h2><p class="pvnote">Use the email from your order. We’ll send you a one-time sign-in link.</p><form id="pvwallet" onsubmit="return false"><label class="pvf"><span>Ticket email</span><input class="pvin" name="email" type="email" autocomplete="email" required></label><button class="pvbtn pk" data-act="pv-wallet-send">Email my sign-in link</button><p role="status" class="pvnote"></p></form></div>');
  }
  const links = '<div class="pvrow"><a class="pvbtn" href="#my-tickets">My tickets</a><button class="pvbtn" data-act="pv-wallet-logout">Sign out</button></div>';
  if (event) {
    const base = '#my-tickets?event=' + encodeURIComponent(event);
    const j = await PV.api(endpoint + "guests?event=" + encodeURIComponent(event) + "&guest=" + encodeURIComponent(qs.get("guest") || ""));
    const guests = j.guests.map(g => '<a class="pvbtn" href="' + E(base + "&guest=" + encodeURIComponent(g.id)) + '">' + E(g.nickname) + '</a>').join(" ");
    const past = j.profile?.history.map(e => '<p><a href="#e/' + E(e.slug) + '">' + E(e.title) + '</a> · ' + E(when(e.start)) + '</p>').join("");
    return pubShell(null, '<div class="pvpanel">' + links + '<h2>Who’s going</h2><div class="pvrow">' + (guests || '<p>No guests have shared a name yet.</p>') + '</div>' + (j.profile ? '<h3>' + E(j.profile.nickname) + '</h3>' + (past || '<p>No shared past events.</p>') : '') + '</div>');
  }
  const rows = wallet.orders.map(o => '<p><a href="#order/' + E(o.id + "." + o.view_token) + '">' + E(o.title) + '</a> · ' + E(when(o.start)) + '</p>').join("");
  return pubShell(null, '<div class="pvpanel">' + links + '<h2>Your tickets and past orders</h2>' + (rows || '<p>No confirmed orders yet.</p>') + '</div><div class="pvpanel" style="margin-top:16px"><h2>Guest profile</h2><p class="pvnote">Enter a first name or nickname to appear to fellow ticket holders at public events. Leave it blank to stay private.</p><form id="pvwallet" onsubmit="return false"><label class="pvf"><span>First name or nickname</span><input class="pvin" name="nickname" maxlength="32" value="' + E(wallet.profile.nickname) + '"></label><label class="pvchk"><input type="checkbox" name="history"' + (wallet.profile.history ? " checked" : "") + '> Share past public events where my order was checked in</label><button class="pvbtn pk" data-act="pv-wallet-profile">Save profile</button></form></div>');
};

PV.acts["pv-wallet-send"] = async button => {
  const f = button.form;
  if (!f.reportValidity()) return;
  await PV.api("ticket-account/send", { email: f.elements.email.value });
  f.querySelector("[role=status]").textContent = "If there are confirmed tickets for that email, check your inbox for a link.";
};
PV.acts["pv-wallet-verify"] = async button => {
  await PV.api("ticket-account/verify", { key: button.dataset.key });
  location.replace("#my-tickets");
};
PV.acts["pv-wallet-logout"] = async () => { await PV.api("ticket-account/logout", {}); PV.go("#my-tickets"); };
PV.acts["pv-wallet-profile"] = async button => {
  await PV.api("ticket-account/profile", { nickname: button.form.elements.nickname.value, history: button.form.elements.history.checked });
  PV.toast("Profile saved.");
};

PV.views.ticket = async ({ parts }) => {
  const tok = parts[1] || ""; let j; try { j = await PV.api("ticket?token=" + encodeURIComponent(tok)) } catch (e) { return pubShell(null, '<div class="pvres bad">Ticket not found</div>') }
  const t = j.ticket; if (j.staff) { PV.after = () => { const b = document.querySelector('[data-act="pv-admit"]'); if (b && !t.checked_in_at && t.status === "valid") b.focus() } }
  return pubShell(null, '<div class="pvpanel" style="max-width:560px;margin:0 auto;text-align:center"><div class="pvlbl">' + E(t.title) + '</div><h2 style="margin:6px 0">' + E(t.attendee || "Guest") + '</h2><p class="pvcode">' + E(t.code) + '</p><p class="muted">' + E(when(t.start)) + '</p>' +
    (t.status !== "valid" ? '<div class="pvres bad" style="margin-top:16px">Not valid<small>This ticket was ' + E(t.status) + '.</small></div>' : t.checked_in_at ? '<div class="pvres dup" style="margin-top:16px">Already checked in<small>' + PV.dt(t.checked_in_at) + '</small></div>' : j.staff ? '<button class="pvbtn pk lg block" style="margin-top:16px" data-act="pv-admit" data-token="' + E(tok) + '" data-ev="' + E(t.event_id) + '">Admit guest</button>' : '<div class="pvres ok" style="margin-top:16px">Valid ticket<small>Show this at the door.</small></div>') +
    '<div id="pvadm" style="margin-top:14px"></div>' + (j.staff ? '<a class="pvbtn" style="margin-top:14px" href="#checkin/' + E(t.event_id) + '">Open door check-in</a>' : '') + '</div>');
};
const resHtml = r => { const c = r.result === "ok" ? "ok" : r.result === "duplicate" ? "dup" : "bad"; return '<div class="pvres ' + c + '" role="status">' + E(r.result === "ok" ? "✓ Admitted" : r.result === "duplicate" ? "Already checked in" : r.result === "void" ? "Not valid: refunded or canceled" : r.result === "wrong_event" ? "Wrong event" : "No ticket found") + '<small>' + E([r.attendee, r.type, r.at ? "at " + PV.dt(r.at) : "", r.result === "ok" && r.admitted ? r.admitted + " admitted" : ""].filter(Boolean).join(" · ")) + '</small></div>' };
PV.acts["pv-admit"] = async t => { const r = await PV.api("checkin", { token: t.dataset.token, event: t.dataset.ev }); document.getElementById("pvadm").innerHTML = resHtml(r); if (r.result === "ok" && navigator.vibrate) navigator.vibrate(80); t.remove() };
/* ---------- door check-in ---------- */
const CK = { stream: null, det: null, loop: 0, last: "", lastAt: 0 };
const stopCam = () => { if (CK.stream) CK.stream.getTracks().forEach(t => t.stop()); CK.stream = null; cancelAnimationFrame(CK.loop) };
window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#checkin")) stopCam() });
PV.views.checkin = async ({ parts }) => {
  if (!PV.me.signedIn) return pubShell(null, '<div class="pvpanel" style="max-width:520px"><h3>Door check-in</h3><p class="muted" style="margin:6px 0 14px">Sign in with the account the host added to the door team.</p><button class="pvbtn pk" data-act="pv-signin">Sign in</button></div>');
  const id = parts[1];
  if (!id) { const hm = PV.me.host ? await PV.api("host/me").catch(() => ({ events: [] })) : { events: [] }; const L = [].concat((hm.events || []).filter(e => ["published", "sales_closed"].includes(e.status)), PV.me.staffEvents || []).filter((e, i, a) => a.findIndex(x => x.id === e.id) === i);
    return PV.shell({ sec: "CHECK-IN" }, '<div class="pvpanel" style="max-width:720px"><h3>Choose an event</h3>' + (L.length ? '<div class="pvlist" style="margin-top:10px">' + L.map(e => '<a class="pvq" href="#checkin/' + E(e.id) + '">' + PV.ic("scan") + '<span><b>' + E(e.title) + '</b><small>' + E(when(e.start)) + '</small></span><i>›</i></a>').join("") + '</div>' : '<p class="muted" style="margin-top:8px">You’re not on the door team for any event that’s on sale.</p>') + '</div>') }
  const s = await PV.api("checkin/stats?event=" + encodeURIComponent(id));
  PV.after = () => ES_start(id);
  return PV.shell({ sec: "CHECK-IN" }, '<div class="pvph"><div><div class="pvlbl">Door check-in</div><h2 style="margin:4px 0">' + E(s.event.title) + '</h2></div><a class="pvbtn sm" href="#checkin">Change event</a></div>' +
    '<div class="pvstats" id="pvckst">' + stats(s) + '</div><div class="pvgrid pvg2" style="margin-top:18px"><div class="pvpanel"><div id="pvcam"></div><div id="pvckr" style="margin-top:14px"></div></div><div class="pvgrid" style="gap:16px">' +
    '<form class="pvpanel" onsubmit="return false"><h3>Enter a ticket code</h3><div class="pvrow" style="margin-top:10px"><input class="pvin" id="pvckcode" placeholder="8-character code" autocapitalize="characters" autocomplete="off" style="flex:1;font:700 20px var(--f-mono,monospace);letter-spacing:.12em"><button class="pvbtn pk" data-act="pv-ck-code" data-ev="' + E(id) + '">Check in</button></div></form>' +
    '<form class="pvpanel" onsubmit="return false"><h3>Find a guest</h3><div class="pvrow" style="margin-top:10px"><input class="pvin" id="pvckq" placeholder="Name or email" style="flex:1"><button class="pvbtn" data-act="pv-ck-search" data-ev="' + E(id) + '">' + PV.ic("search") + 'Search</button></div><div id="pvcks" class="pvlist" style="margin-top:10px"></div></form>' +
    '<div class="pvpanel"><h3>Recent</h3><div class="pvlist" id="pvckh" style="margin-top:10px">' + hist(s.history) + '</div></div></div></div>');
};
const stats = s => [["ticket", s.sold, "Tickets"], ["check", s.admitted, "Checked in"], ["users", Math.max(0, s.sold - s.void - s.admitted), "Still to arrive"], ["shield", s.void, "Void"]].map(([i, v, l]) => '<div class="pvstat">' + PV.ic(i) + '<div><b>' + v + '</b><small>' + l + '</small></div></div>').join("");
const hist = H => H.length ? H.map(h => '<div class="pvli"><span class="pvpill ' + (h.result === "ok" ? "ok" : h.result === "duplicate" ? "warn" : "bad") + '">' + E(h.result.replace("_", " ")) + '</span><div><b>' + E(h.attendee || h.code || "") + '</b><small>' + PV.ago(h.at) + '</small></div></div>').join("") : '<p class="muted">No scans yet.</p>';
async function ES_start(id) {
  const cam = document.getElementById("pvcam"); if (!cam) return; stopCam(); CK.ev = id;
  const hasDet = "BarcodeDetector" in window; cam.innerHTML = hasDet ? '<div class="pvscan"><video playsinline muted></video><div class="frame"></div></div><p class="pvnote" style="margin-top:8px">Point the camera at a ticket QR code.</p>' : '<div class="pvbanner tl">This browser can’t scan inside the page. Open your phone’s camera app and point it at the ticket QR code: it opens the ticket here with an <b>Admit guest</b> button. Or type the code.</div>';
  if (!hasDet) return; try { CK.det = new BarcodeDetector({ formats: ["qr_code"] }); CK.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); const v = cam.querySelector("video"); v.srcObject = CK.stream; await v.play();
    const tick = async () => { if (!CK.stream || !document.getElementById("pvcam")) return stopCam(); try { const c = await CK.det.detect(v); if (c[0]) { const raw = c[0].rawValue; if (raw !== CK.last || Date.now() - CK.lastAt > 4000) { CK.last = raw; CK.lastAt = Date.now(); await ckDo({ token: raw, event: id }) } } } catch (e) { } CK.loop = requestAnimationFrame(() => setTimeout(tick, 250)) }; tick() }
  catch (e) { cam.innerHTML = '<div class="pvbanner">Camera unavailable (' + E(e.message) + '). Type the ticket code instead.</div>' }
}
async function ckDo(body) { const r = await PV.api("checkin", body); const out = document.getElementById("pvckr"); if (out) out.innerHTML = resHtml(r); if (navigator.vibrate) navigator.vibrate(r.result === "ok" ? 80 : [60, 60, 60]); const s = await PV.api("checkin/stats?event=" + encodeURIComponent(CK.ev)).catch(() => null); if (s) { const a = document.getElementById("pvckst"), b = document.getElementById("pvckh"); if (a) a.innerHTML = stats(s); if (b) b.innerHTML = hist(s.history) } return r }
PV.acts["pv-ck-code"] = async t => { const i = document.getElementById("pvckcode"); if (!i.value.trim()) return; await ckDo({ code: i.value, event: t.dataset.ev }); i.value = ""; i.focus() };
PV.acts["pv-ck-search"] = async t => { const q = document.getElementById("pvckq").value.trim(); if (!q) return; const j = await PV.api("checkin/search?event=" + encodeURIComponent(t.dataset.ev) + "&q=" + encodeURIComponent(q)); document.getElementById("pvcks").innerHTML = j.tickets.length ? j.tickets.map(x => '<div class="pvli"><div><b>' + E(x.attendee || x.name) + '</b><small>' + E(x.email) + ' · ' + E(x.code) + (x.checked_in_at ? " · in " + PV.dt(x.checked_in_at) : "") + '</small></div>' + (x.status === "valid" && !x.checked_in_at ? '<button class="pvbtn sm pk" data-act="pv-ck-one" data-code="' + E(x.code) + '" data-ev="' + E(t.dataset.ev) + '">Admit</button>' : '<span class="pvpill ' + (x.status !== "valid" ? "bad" : "") + '">' + (x.status !== "valid" ? E(x.status) : "In") + '</span>') + '</div>').join("") : '<p class="muted">No match.</p>' };
PV.acts["pv-ck-one"] = async t => { await ckDo({ code: t.dataset.code, event: t.dataset.ev }); t.replaceWith(Object.assign(document.createElement("span"), { className: "pvpill", textContent: "In" })) };
/* ---------- host dashboard ---------- */
const hnav = (d) => [["#host", "Dashboard", "grid"], ["#host/events", "Events", "cal"], ["#host/new", "Create event", "plus"], ["#host/invites", "Invite guests", "link"], ["#host/earnings", "Earnings", "cash"], ["#host/profile", "Host profile", "user"], ["#host/organizations", "Groups & organizations", "users"], ["#host/verify", "Peach verification", "shield"], ["#host/gallery", "Gallery", "eye"], ["#checkin", "Door check-in", "scan"]];
const hshell = (d, hero, body) => PV.shell({ sec: "ENTERTAINMENT", nav: hnav(d), card: [d.host.name, d.host.verified ? (d.host.official ? "Official Grooveville" : "Peach Verified host") : "Host", "star"], hero }, body);
PV.views.host = async ({ parts, qs }) => {
  if (!PV.me.signedIn) return pubShell(entHero("Host with Grooveville", "Create events, sell tickets and check guests in."), '<div class="pvrow"><button class="pvbtn pk lg" data-act="pv-signup">Create account</button><button class="pvbtn lg" data-act="pv-signin">Sign in</button></div>');
  const d = await PV.api("host/me"), sub = parts[1] || "";
  if (!d.host) return pubShell(entHero("Become a host", "Your public host profile is how guests find your events."), profileForm(null));
  if (sub === "invites") return PV.inviteHost({ id: parts[2], qs, context: d, shell: body => hshell(d, null, body) });
  if (sub === "organizations") return hshell(d, null, organizationsView(d, parts[2]));
  if (sub === "profile") return hshell(d, null, profileForm(d.host));
  if (sub === "verify") return hshell(d, null, verify(d));
  if (sub === "gallery") return hshell(d, null, gallery(d));
  if (sub === "earnings") return hshell(d, null, earnings(d));
  if (sub === "new") return hshell(d, null, await editor(d, null));
  if (sub === "event" && parts[2]) { const e = d.events.find(x => x.id === parts[2]); if (!e) return hshell(d, null, '<div class="pvempty">Event not found.</div>'); if (parts[3] === "guests") return hshell(d, null, await guests(d, e)); if (parts[3] === "settlement") return hshell(d, null, await settlement(e)); return hshell(d, null, await editor(d, e)) }
  if (sub === "events") return hshell(d, null, eventsList(d, d.events));
  const up = d.events.filter(e => !["completed", "canceled"].includes(e.status)), gross = d.events.reduce((a, e) => a + (e.sales ? e.sales.gross - e.sales.refunds : 0), 0), tix = d.events.reduce((a, e) => a + (e.sales ? e.sales.tickets : 0), 0);
  return hshell(d, entHero("Welcome, " + E(d.host.name) + ".", "Your events, tickets and settlements.", "Host dashboard"),
    (!d.host.verified ? '<div class="pvbanner tl">Get the Grooveville Peach Verified badge on your profile and events. <a href="#host/verify">Request verification</a></div>' : '') +
    '<div class="pvstats">' + [["cal", up.length, "Active events"], ["ticket", tix, "Tickets sold"], ["cash", $m(gross), "Ticket sales (net of refunds)"], ["star", d.host.verified ? "Verified" : "Not yet", "Peach Verified"]].map(([i, v, l]) => '<div class="pvstat">' + PV.ic(i) + '<div><b>' + v + '</b><small>' + l + '</small></div></div>').join("") + '</div>' +
    '<div class="pvgrid pvg2" style="margin-top:18px"><div class="pvpanel"><div class="pvph"><h3>Your events</h3><a class="pvbtn sm pk" href="#host/new">' + PV.ic("plus") + 'Create event</a></div>' + eventsList(d, up.slice(0, 6), true) + '</div>' +
    '<div class="pvpanel"><h3>Quick actions</h3>' + [["#h/" + d.host.slug, "eye", "View public profile", "/entertainment/hosts/" + d.host.slug], ["#host/new", "plus", "Create an event", "Pick a location, price tickets, submit for approval"], ["#checkin", "scan", "Door check-in", "Scan tickets with your phone"], ["#host/earnings", "cash", "Earnings", "Settlements after each event"]].map(([h, i, t, s]) => '<a class="pvq" href="' + h + '">' + PV.ic(i) + '<span><b>' + t + '</b><small>' + E(s) + '</small></span><i>›</i></a>').join("") + '</div></div>');
};
function eventsList(d, L, compact) { return L.length ? '<div class="pvlist">' + L.map(e => '<div class="pvli"><div class="pvthumb">' + img(e.flyer_key) + '</div><div><b>' + E(e.title) + '</b><small>' + E(when(e.start)) + ' · ' + E(e.lname || e.venue_name || "") + (e.sales ? ' · ' + e.sales.tickets + ' sold' : '') + '</small></div><div class="pvrow"><span class="pvpill ' + (ESTAT[e.status] || ["", ""])[1] + '">' + (ESTAT[e.status] || [e.status])[0] + '</span><a class="pvbtn sm" href="#host/event/' + E(e.id) + '">Manage</a>' + (compact ? '' : '<a class="pvbtn sm" href="#host/event/' + E(e.id) + '/guests">Guests</a>') + '</div></div>').join("") + '</div>' : '<div class="pvempty">No events yet. <a href="#host/new">Create your first event</a></div>' }
function organizationsView(d, id) {
  const orgs = d.organizations || [];
  if (!id) return '<div class="pvph"><h2>Groups &amp; organizations</h2><a class="pvbtn pk" href="#host/organizations/new">Create organization</a></div>' +
    (orgs.length ? '<div class="pvlist">' + orgs.map(o => '<div class="pvli"><b>' + E(o.name) + '</b><div class="pvrow"><a class="pvbtn sm" href="#o/' + E(o.slug) + '">View page</a><a class="pvbtn sm" href="#host/organizations/' + E(o.id) + '">Edit branding</a></div></div>').join("") + '</div>' : '<p class="pvempty">Create a branded event page under your host profile.</p>');
  const org = orgs.find(o => o.id === id);
  if (!org && id !== "new") return '<p class="pvempty">Organization not found.</p>';
  return '<form id="pv-org-form" class="pvpanel pvform" onsubmit="return false"><h2>' + (org ? "Edit organization" : "Create organization") + '</h2>' +
    '<input type="hidden" name="id" value="' + E(org?.id) + '"><label class="pvf"><span>Name</span><input class="pvin" name="name" maxlength="80" value="' + E(org?.name) + '"></label>' +
    '<label class="pvf"><span>Page address</span><input class="pvin" name="slug" maxlength="60" value="' + E(org?.slug) + '" placeholder="your-organization"></label>' +
    '<label class="pvf"><span>About the organization</span><textarea name="bio" maxlength="3000">' + E(org?.bio) + '</textarea></label>' +
    (org?.photo ? '<span class="pvav xl">' + img(org.photo, org.name) + '</span>' : '') +
    '<label class="pvf"><span>Logo or photo</span><input class="pvin" type="file" name="photo" accept="image/png,image/jpeg,image/webp"></label>' +
    '<label class="pvf"><span>Brand color</span><input type="color" name="accent" value="' + E(org?.accent || "#f1ae8a") + '"></label>' +
    '<p class="pvnote">Choose this organization in the event editor to list public events on its page.</p><div class="pvrow"><button class="pvbtn pk" data-act="pv-org-save">Save organization</button><a class="pvbtn" href="#host/organizations">Cancel</a></div></form>';
}
PV.acts["pv-org-save"] = async () => {
  const form = new FormData(document.getElementById("pv-org-form"));
  const b = Object.fromEntries(form);
  delete b.photo;
  const file = form.get("photo");
  if (file?.size) b.photo = (await PV.upload(file, "pub")).key;
  await PV.api("host/organizations", b);
  PV.toast("Organization saved");
  PV.go("#host/organizations");
};
function profileForm(h) { h = h || {}; const so = h.socials || {};
  return '<form class="pvpanel pvform c2" id="pvhp" onsubmit="return false" style="max-width:860px"><h3 class="full">' + (h.id ? "Host profile" : "Create your host profile") + '</h3><label class="pvf"><span>Host / brand name</span><input class="pvin" name="name" value="' + E(h.name || "") + '" maxlength="80"></label><label class="pvf"><span>Profile address</span><input class="pvin" name="slug" value="' + E(h.slug || "") + '" placeholder="your-name" maxlength="60"><small class="pvnote">' + E(ORIGIN()) + '/entertainment/hosts/<b>' + E(h.slug || "your-name") + '</b></small></label>' +
    '<label class="pvf"><span>City / area</span><input class="pvin" name="location" value="' + E(h.location || "") + '" maxlength="120"></label><label class="pvf"><span>Public host photo</span>' + (h.photo_key ? '<span class="pvav xl">' + img(h.photo_key, h.name) + '</span>' : '') + '<input class="pvin" type="file" name="photo" accept="image/png,image/jpeg,image/webp"></label>' + (PV.me.hasPhoto ? '<label class="pvchk full"><input type="checkbox" name="use_account_photo"> Use my account photo publicly on this host page</label>' : '') + '<label class="pvf full"><span>Bio</span><textarea name="bio" maxlength="3000">' + E(h.bio || "") + '</textarea></label>' +
    ["instagram", "tiktok", "x", "facebook", "youtube", "website"].map(k => '<label class="pvf"><span>' + (k === "x" ? "X" : k[0].toUpperCase() + k.slice(1)) + ' (https://…)</span><input class="pvin" name="so_' + k + '" value="' + E(so[k] || "") + '" placeholder="https://"></label>').join("") +
    '<div class="full"><button class="pvbtn pk" data-act="pv-hp-save">' + (h.id ? "Save profile" : "Create profile") + '</button></div></form>' }
PV.acts["pv-hp-save"] = async () => { const f = document.getElementById("pvhp"), F = new FormData(f), b = { name: F.get("name"), slug: F.get("slug"), location: F.get("location"), bio: F.get("bio"), socials: {} };
  for (const [k, v] of F) if (k.startsWith("so_")) b.socials[k.slice(3)] = v; b.use_account_photo = F.has("use_account_photo"); const ph = F.get("photo"); if (ph && ph.size) b.photo_key = (await PV.upload(ph, "pub")).key;
  await PV.api("host/profile", b); PV.meAt = 0; PV.toast("Profile saved"); PV.go("#host") };
function verify(d) { const v = d.verification;
  if (d.host.verified) return '<div class="pvpanel" style="max-width:720px"><h3>' + PV.badge(d.host, true) + ' You’re Peach Verified</h3><p class="muted" style="margin-top:8px">The badge appears on your profile and events. Grooveville can remove it if the account no longer meets the standards.</p></div>';
  return '<div class="pvpanel" style="max-width:760px"><h3>Grooveville Peach Verified</h3><p class="muted" style="margin:8px 0 14px">Grooveville reviews your identity or business documents and, if approved, adds the peach badge to your profile and events. Only Grooveville administrators can grant it. Your documents are stored privately, seen only by Grooveville reviewers, and deleted 90 days after the decision.</p>' +
    (v && v.status === "submitted" ? '<div class="pvbanner tl">Your request was sent ' + PV.date(v.created) + ' and is being reviewed.</div>' : (v && v.status === "rejected" ? '<div class="pvbanner">Last request was not approved' + (v.decision_note ? ': ' + E(v.decision_note) : '') + '. You can submit again.</div>' : '') +
      '<form class="pvform c2" id="pvhv" onsubmit="return false"><label class="pvf"><span>Legal name</span><input class="pvin" name="legal_name" value="' + E(PV.fullName(PV.me.profile)) + '"></label><label class="pvf"><span>Business name (optional)</span><input class="pvin" name="business_name"></label><label class="pvf full"><span>Photo ID or business documents (up to 5; images or PDF)</span><input class="pvin" type="file" name="docs" multiple accept="image/png,image/jpeg,application/pdf"></label><label class="pvf full"><span>Anything Grooveville should know (optional)</span><textarea name="note" maxlength="1000"></textarea></label><div class="full"><button class="pvbtn pk" data-act="pv-hv">Submit for review</button></div></form>') + '</div>' }
PV.acts["pv-hv"] = async () => { const F = new FormData(document.getElementById("pvhv")), files = F.getAll("docs").filter(f => f && f.size).slice(0, 5); if (!files.length) throw new Error("Choose at least one document"); const keys = []; for (const f of files) keys.push((await PV.upload(f, "verification")).key); await PV.api("host/verify", { legal_name: F.get("legal_name"), business_name: F.get("business_name"), note: F.get("note"), doc_keys: keys }); PV.toast("Submitted for review"); PV.refresh() };
function gallery(d) { return '<div class="pvpanel"><h3>Gallery</h3><p class="pvnote" style="margin:4px 0 12px">Photos from your events, shown on your public profile. Upload only photos you have the right to share.</p><form class="pvrow" id="pvhg" onsubmit="return false"><input class="pvin" type="file" name="photo" accept="image/png,image/jpeg,image/webp"><input class="pvin" name="caption" placeholder="Caption (optional)" maxlength="200"><select class="pvin" name="event_id"><option value="">No event</option>' + d.events.map(e => '<option value="' + E(e.id) + '">' + E(e.title) + '</option>').join("") + '</select><button class="pvbtn pk" data-act="pv-hg">Add photo</button></form><div class="pvcards" style="margin-top:16px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">' + d.gallery.map(g => '<div class="pvcardx"><div class="pvcimg">' + img(g.key, g.caption) + '</div><div class="pvcb"><small>' + E(g.caption || "") + '</small><button class="pvbtn sm" data-act="pv-hg-del" data-id="' + E(g.id) + '">Remove</button></div></div>').join("") + '</div></div>' }
PV.acts["pv-hg"] = async () => { const F = new FormData(document.getElementById("pvhg")), f = F.get("photo"); if (!f || !f.size) throw new Error("Choose a photo"); const up = await PV.upload(f, "pub"); await PV.api("host/gallery", { key: up.key, caption: F.get("caption"), event_id: F.get("event_id") }); PV.refresh() };
PV.acts["pv-hg-del"] = async t => { if (!confirm("Remove this photo?")) return; await PV.api("host/gallery", { remove: t.dataset.id }); PV.refresh() };
/* ---------- event editor ---------- */
const dtv = s => s ? String(s).slice(0, 16) : "";
async function editor(d, e) {
  const L = (await PV.api("locations")).locations || [], ag = e && e.agreement, locked = ag && ["sent", "signed"].includes(ag.status), st = e ? e.status : "draft";
  const T = e ? (await PV.api("host/event/guests?id=" + encodeURIComponent(e.id)).catch(() => ({ types: [], promos: [] }))) : { types: [], promos: [] };
  const types = T.types.filter(t => t.status === "active"), promos = T.promos;
  ED = { e, L, types: types.length ? types.map(t => ({ id: t.id, name: t.name, price: (t.price_cents / 100).toFixed(2), qty: t.qty, max_per_order: t.max_per_order, sold: t.sold + t.held, sales_start: dtv(t.sales_start), sales_end: dtv(t.sales_end) })) : [{ name: "General admission", price: "", qty: "", max_per_order: 10 }], promos: promos.map(p => ({ code: p.code, kind: p.kind, value: p.kind === "pct" ? p.value / 100 : (p.value / 100).toFixed(2), max_uses: p.max_uses, expires: dtv(p.expires), used: p.used })) };
  PV.after = root => { const f = root.querySelector("#pvev"); if (!f) return; const sync = () => { const v = f.querySelector("[name=location_id]").value, ext = !v, l = L.find(x => x.id === v); f.querySelectorAll(".pvext").forEach(x => x.style.display = ext ? "" : "none"); const svc = f.querySelector("#pvsvc"); svc.innerHTML = l && l.services.length ? '<span class="pvlbl">Services</span>' + l.services.map(s => '<label class="pvchk"><input type="checkbox" name="svc" value="' + E(s.id) + '"' + (s.required || (e && e.services.includes(s.id)) ? " checked" : "") + (s.required ? " disabled" : "") + '><span>' + E(s.name) + (s.required ? " (required)" : s.requiredOverGuests ? " (required over " + s.requiredOverGuests + " guests)" : "") + '</span></label>').join("") : ""; const info = f.querySelector("#pvlocinfo"); info.innerHTML = l ? '<p class="pvnote">' + E(l.address || "") + (l.capacity ? " · permitted capacity " + l.capacity : "") + (l.restrictions ? " · " + E(l.restrictions) : "") + (!l.authorized ? ' · <b>not yet authorized for events</b>' : '') + '</p>' : '<p class="pvnote">Independent event: Grooveville provides tickets and check-in. Confirm your venue authorization before submitting.</p>'; const pw = f.querySelector("#pvpwrow"); pw.style.display = f.querySelector("[name=visibility]").value === "password" ? "" : "none" }; f.addEventListener("change", sync); sync(); drawTT() };
  const loc = e ? e.location_id || "" : "";
  const share = e && ["published", "sales_closed"].includes(e.status) ? shareBox(e) : "";
  return '<a class="pvprice" href="#host/events" style="text-decoration:none">‹ Events</a><div class="pvph" style="margin:10px 0 16px"><h2>' + (e ? E(e.title) : "Create an event") + '</h2>' + (e ? '<span class="pvpill ' + (ESTAT[st] || ["", ""])[1] + '">' + (ESTAT[st] || [st])[0] + '</span>' : '') + '</div>' +
    (e ? steps(e) : '') + (e && e.admin_note && st === "rejected" ? '<div class="pvbanner">Grooveville: ' + E(e.admin_note) + '</div>' : '') + (locked ? '<div class="pvbanner tl">The agreement for this event is signed. Changing the date, time, location, attendance or services needs an amendment from Grooveville.</div>' : '') + share +
    '<form class="pvpanel pvform c2" id="pvev" onsubmit="return false"><h3 class="full">Details</h3><label class="pvf full"><span>Title</span><input class="pvin" name="title" value="' + E(e ? e.title : "") + '" maxlength="120"></label>' +
    (d.organizations?.length ? '<label class="pvf full"><span>Presenting organization</span><select class="pvin" name="organization_id"><option value="">My host profile</option>' + d.organizations.map(o => '<option value="' + E(o.id) + '"' + (e?.organization_id === o.id ? " selected" : "") + '>' + E(o.name) + '</option>').join("") + '</select></label>' : '') +
    '<label class="pvf full"><span>Description</span><textarea name="description" maxlength="6000" rows="5">' + E(e ? e.description : "") + '</textarea></label><label class="pvf"><span>Flyer (image)</span><input class="pvin" type="file" name="flyer" accept="image/png,image/jpeg,image/webp"></label><label class="pvf"><span>Category</span><input class="pvin" name="category" value="' + E(e ? e.category : "") + '" placeholder="Party, concert, workshop…"></label>' +
    '<label class="pvf"><span>Starts</span><input class="pvin" type="datetime-local" name="start" value="' + E(dtv(e && e.start)) + '"></label><label class="pvf"><span>Ends</span><input class="pvin" type="datetime-local" name="end" value="' + E(dtv(e && e.end)) + '"></label>' +
    '<h3 class="full" style="margin-top:8px">Location</h3><label class="pvf full"><span>Location</span><select class="pvin" name="location_id"><option value="">Independent event · use my own venue</option>' + ["owned", "partner"].map(c => { const g = L.filter(l => l.category === c); return g.length ? '<optgroup label="' + (c === "owned" ? "Grooveville locations" : "Partner locations") + '">' + g.map(l => '<option value="' + E(l.id) + '"' + (loc === l.id ? " selected" : "") + '>' + E(l.name) + '</option>').join("") + '</optgroup>' : "" }).join("") + '</select><div id="pvlocinfo"></div></label>' +
    '<label class="pvf pvext"><span>Venue name</span><input class="pvin" name="venue_name" value="' + E(e ? e.venue_name : "") + '"></label><label class="pvf pvext"><span>Venue address</span><input class="pvin" name="venue_address" value="' + E(e ? e.venue_address : "") + '"></label>' +
    '<label class="pvf"><span>Maximum attendance (ticket capacity)</span><input class="pvin" type="number" min="1" name="capacity" value="' + E(e ? e.capacity : "") + '"></label><label class="pvf"><span>Expected attendance (for pricing)</span><input class="pvin" type="number" min="1" name="expected" value="' + E(e ? e.expected : "") + '"></label>' +
    '<label class="pvf"><span>Setup hours before</span><input class="pvin" type="number" min="0" max="24" name="setup_hours" value="' + E(e ? e.setup_hours : 0) + '"></label><label class="pvf"><span>Breakdown hours after</span><input class="pvin" type="number" min="0" max="24" name="breakdown_hours" value="' + E(e ? e.breakdown_hours : 0) + '"></label><div class="full" id="pvsvc"></div>' +
    '<h3 class="full" style="margin-top:8px">Tickets</h3><div class="full" id="pvtts"></div><div class="full"><button class="pvbtn sm" data-act="pv-tt-add">' + PV.ic("plus") + 'Add ticket type</button></div>' +
    '<label class="pvf"><span>Sales open (blank = when published)</span><input class="pvin" type="datetime-local" name="sales_open" value="' + E(dtv(e && e.sales_open)) + '"></label><label class="pvf"><span>Sales close (blank = event end)</span><input class="pvin" type="datetime-local" name="sales_close" value="' + E(dtv(e && e.sales_close)) + '"></label>' +
    '<h3 class="full" style="margin-top:8px">Promo codes</h3><div class="full" id="pvpcs"></div><div class="full"><button class="pvbtn sm" data-act="pv-pc-add">' + PV.ic("plus") + 'Add promo code</button></div>' +
    '<h3 class="full" style="margin-top:8px">Visibility &amp; policies</h3><label class="pvf"><span>Who can see it</span><select class="pvin" name="visibility">' + Object.entries(VIS).map(([k, v]) => '<option value="' + k + '"' + ((e ? e.visibility : "public") === k ? " selected" : "") + '>' + v + '</option>').join("") + '</select></label><label class="pvf" id="pvpwrow"><span>Event password' + (e && e.visibility === "password" ? " (leave blank to keep)" : "") + '</span><input class="pvin" type="password" name="password" autocomplete="new-password"></label>' +
    '<label class="pvf"><span>Age requirement</span><input class="pvin" name="age" value="' + E(e ? e.age : "") + '" placeholder="All ages, 18+, 21+"></label><label class="pvf"><span>Contact for guests</span><input class="pvin" name="contact" value="' + E(e ? e.contact : "") + '"></label><label class="pvf full"><span>Refund policy</span><textarea name="refund_policy" maxlength="1500">' + E(e ? e.refund_policy : "") + '</textarea></label>' +
    '<div class="full pvrow"><button class="pvbtn pk" data-act="pv-ev-save">' + (e ? "Save changes" : "Save event") + '</button></div></form>' + (e ? '<div id="pvoffers" style="margin-top:18px">' + await offers(d, e) + '</div>' : '');
}
let ED = null;
function steps(e) { const ag = e.agreement, done = { saved: true, terms: !!e.agreement_id, submitted: !["draft", "rejected"].includes(e.status), approved: ["approved", "published", "sales_closed", "completed"].includes(e.status), signed: ag && ag.status === "signed", published: ["published", "sales_closed", "completed"].includes(e.status) };
  return '<div class="pvsteps">' + [["saved", "Details"], ["terms", "Choose pricing"], ["submitted", "Submit"], ["approved", "Grooveville approval"], ["signed", "Sign agreement"], ["published", "Publish"]].map(([k, l], i) => '<div class="' + (done[k] ? "on" : "") + '"><b>' + (done[k] ? "✓" : i + 1) + '</b><span>' + l + '</span></div>').join("") + '</div>' }
function drawTT() { const a = document.getElementById("pvtts"), b = document.getElementById("pvpcs"); if (!a) return;
  a.innerHTML = ED.types.map((t, i) => '<div class="pvttrow"><input class="pvin" data-tt="name" data-i="' + i + '" value="' + E(t.name) + '" placeholder="Ticket name"><input class="pvin" data-tt="price" data-i="' + i + '" value="' + E(t.price) + '" placeholder="Price $ (0 = free)" inputmode="decimal"' + (t.sold ? " disabled title=\"Has sales; price is locked\"" : "") + '><input class="pvin" data-tt="qty" data-i="' + i + '" value="' + E(t.qty) + '" placeholder="Quantity" inputmode="numeric"><input class="pvin" data-tt="max_per_order" data-i="' + i + '" value="' + E(t.max_per_order) + '" placeholder="Max/order" inputmode="numeric"><button class="pvbtn sm" data-act="pv-tt-del" data-i="' + i + '" aria-label="Remove">×</button>' + (t.sold ? '<small class="pvnote">' + t.sold + ' sold</small>' : '') + '</div>').join("");
  b.innerHTML = ED.promos.map((p, i) => '<div class="pvttrow"><input class="pvin" data-pc="code" data-i="' + i + '" value="' + E(p.code) + '" placeholder="CODE"><select class="pvin" data-pc="kind" data-i="' + i + '"><option value="pct"' + (p.kind !== "amount" ? " selected" : "") + '>% off</option><option value="amount"' + (p.kind === "amount" ? " selected" : "") + '>$ off</option></select><input class="pvin" data-pc="value" data-i="' + i + '" value="' + E(p.value) + '" placeholder="Amount"><input class="pvin" data-pc="max_uses" data-i="' + i + '" value="' + E(p.max_uses || "") + '" placeholder="Max uses (blank = any)"><input class="pvin" type="datetime-local" data-pc="expires" data-i="' + i + '" value="' + E(p.expires || "") + '" title="Expires">' + (p.used ? '<small class="pvnote">used ' + p.used + '</small>' : '<button class="pvbtn sm" data-act="pv-pc-del" data-i="' + i + '" aria-label="Remove">×</button>') + '</div>').join("") || '<p class="pvnote">No promo codes.</p>';
  if (!a._b) { a._b = 1; document.getElementById("pvev").addEventListener("input", ev => { const x = ev.target; if (x.dataset.tt) ED.types[+x.dataset.i][x.dataset.tt] = x.value; if (x.dataset.pc) ED.promos[+x.dataset.i][x.dataset.pc] = x.value }) } }
PV.acts["pv-tt-add"] = () => { ED.types.push({ name: "", price: "", qty: "", max_per_order: 10 }); drawTT() };
PV.acts["pv-tt-del"] = t => { const x = ED.types[+t.dataset.i]; if (x.sold && !confirm("This type has sales. Removing it stops new sales; existing tickets stay valid.")) return; ED.types.splice(+t.dataset.i, 1); drawTT() };
PV.acts["pv-pc-add"] = () => { ED.promos.push({ code: "", kind: "pct", value: "", max_uses: "" }); drawTT() };
PV.acts["pv-pc-del"] = t => { ED.promos.splice(+t.dataset.i, 1); drawTT() };
const toC = v => { const n = Number(String(v || "").replace(/[$,\s]/g, "")); return isFinite(n) ? Math.round(n * 100) : NaN };
PV.acts["pv-ev-save"] = async () => { const f = document.getElementById("pvev"), F = new FormData(f), b = {}; for (const k of ["title", "description", "category", "start", "end", "location_id", "venue_name", "venue_address", "capacity", "expected", "setup_hours", "breakdown_hours", "sales_open", "sales_close", "visibility", "password", "age", "contact", "refund_policy"]) b[k] = F.get(k) || "";
  if (F.has("organization_id")) b.organization_id = F.get("organization_id");
  if (ED.e) b.id = ED.e.id; b.services = [...f.querySelectorAll("[name=svc]:checked")].map(x => x.value); const fl = F.get("flyer"); if (fl && fl.size) b.flyer_key = (await PV.upload(fl, "pub")).key;
  b.tickets = ED.types.filter(t => t.name).map(t => { const pc = toC(t.price || 0); if (isNaN(pc) || pc < 0) throw new Error("Check the price for “" + t.name + "”"); if (pc > 0 && pc < 50) throw new Error("Paid tickets must be at least $0.50"); return { id: t.id, name: t.name, price_cents: pc, qty: +t.qty, max_per_order: +t.max_per_order || 10 } });
  if (!b.tickets.length) throw new Error("Add at least one ticket type"); for (const t of b.tickets) if (!(t.qty > 0)) throw new Error("Set a quantity for “" + t.name + "”");
  b.promos = ED.promos.filter(p => p.code).map(p => ({ code: p.code, kind: p.kind, value: p.kind === "pct" ? Math.round(Number(p.value) * 100) : toC(p.value), max_uses: +p.max_uses || 0, expires: p.expires || "" }));
  try { const j = await PV.api("host/event/save", b); PV.toast("Saved"); if (!ED.e) location.hash = "#host/event/" + j.id; else PV.refresh() } catch (e) { if (e.j && e.j.code === "amendment") { PV.toast(e.message); return } throw e } };
async function offers(d, e) {
  const ag = e.agreement, accepted = ag && JSON.parse(ag.terms || "{}");
  const selected = o => ag?.arrangement === o.arrangement && (o.arrangement !== "ticketing" || (accepted.platformFeeBps === o.platformFee.feeBps && !accepted.perTicketCents && accepted.processingBorneBy === o.processingBorneBy && (accepted.buyerProcessingBps || 0) === (o.buyerProcessingBps || 0)));
  let html = '<div class="pvpanel"><h3>Pricing &amp; agreement</h3>';
  if (ag) { html += '<div class="pvbanner ' + (ag.status === "signed" ? "ok" : "tl") + '" style="margin-top:10px">' + E(ARR[ag.arrangement] || ag.arrangement) + ' · terms accepted ' + PV.date(ag.accepted_at) + ' · agreement ' + E({ accepted: "waiting for Grooveville to send it for signature", sent: "ready for your signature", signed: "signed" }[ag.status] || ag.status) + '</div>' + (ag.doc_id && ag.status !== "signed" ? '<a class="pvbtn pk" style="margin-top:12px" href="#sign/' + E(ag.doc_id) + '">Review &amp; sign the agreement</a>' : ag.doc_id ? '<a class="pvbtn" style="margin-top:12px" href="#sign/' + E(ag.doc_id) + '">View agreement</a>' : '') + termsList(accepted) }
  if (!["draft", "rejected"].includes(e.status)) return html + actions(d, e) + '</div>';
  let q; try { q = await PV.api("host/event/quote", { id: e.id }) } catch (er) { return html + '<div class="pvbanner">' + E(er.message) + '</div></div>' }
  if (q.errors && q.errors.length) return html + '<div class="pvbanner" style="margin-top:10px">' + q.errors.map(E).join("<br>") + '</div><p class="pvnote">Fix the details above and save to see your options.</p></div>';
  html += '<p class="pvnote" style="margin:6px 0 14px">' + (q.owned ? "Grooveville event." : q.offers.length > 1 ? "Two ways to use this location. Compare them and choose one. The terms you accept are locked for this event." : "Your terms for this event.") + '</p><div class="pvoffers">' + q.offers.map(o => '<div class="pvoffer' + (selected(o) ? " on" : "") + '"><div class="pvlbl">' + E(ARR[o.arrangement] || o.label) + '</div><div class="pvbig" style="font-size:30px">' + (o.arrangement === "flat" ? $m(o.totalCents) : o.arrangement === "share" ? (o.shareBps / 100) + "%" : o.arrangement === "ticketing" ? (o.platformFee.feeBps / 100).toFixed(2) + "%" : "") + '</div><p class="pvnote">' + E(o.note || "") + '</p>' + (o.payout ? '<p class="pvnote">' + E(o.payout) + '</p>' : '') + '<div class="pvcalc">' + (o.lines || []).map((l, li) => '<div><span>' + E(l.label) + '</span><span class="pvmoney">' + PV.lineVal(l, li) + '</span></div>').join("") + (o.depositCents ? '<div class="sub"><span>Refundable deposit</span><span>' + $m(o.depositCents) + '</span></div>' : '') + (o.minGuaranteeCents ? '<div class="sub"><span>Minimum guarantee</span><span>' + $m(o.minGuaranteeCents) + '</span></div>' : '') + (o.platformFee && o.arrangement === "flat" ? '<div class="sub"><span>Ticketing fee</span><span>' + (o.platformFee.feeBps / 100) + '%' + (o.platformFee.perTicketCents ? " + " + $m(o.platformFee.perTicketCents) + "/ticket" : "") + '</span></div>' : '') + '</div><button class="pvbtn ' + (selected(o) ? "" : "pk") + ' block" style="margin-top:12px" data-act="pv-offer" data-id="' + E(e.id) + '" data-arr="' + E(o.arrangement) + '" data-fee-bps="' + E(o.platformFee?.feeBps) + '" data-buyer-bps="' + E(o.buyerProcessingBps || 0) + '">' + (selected(o) ? "Selected" : "Choose this option") + '</button></div>').join("") + '</div>' + (q.cancelPolicy ? '<p class="pvnote" style="margin-top:10px">Cancellation: ' + E(q.cancelPolicy) + '</p>' : '');
  return html + actions(d, e) + '</div>';
}
function termsList(t) { if (!t || !t.arrangement) return ""; return '<details style="margin-top:12px"><summary class="pvnote">Accepted terms (locked)</summary><div class="pvcalc" style="margin-top:8px">' + (t.lines || []).map((l, li) => '<div><span>' + E(l.label) + '</span><span>' + PV.lineVal(l, li) + '</span></div>').join("") + (t.rentalCents ? '<div class="tot"><span>Location rental</span><span>' + $m(t.rentalCents) + '</span></div>' : '') + (t.depositCents ? '<div class="sub"><span>Deposit</span><span>' + $m(t.depositCents) + '</span></div>' : '') + (t.shareBps ? '<div class="sub"><span>Revenue share</span><span>' + t.shareBps / 100 + '%' + (t.minGuaranteeCents ? " (min " + $m(t.minGuaranteeCents) + ")" : "") + '</span></div>' : '') + '</div><p class="pvnote" style="margin-top:8px">' + E(t.refundsAndChargebacks || "") + '</p></details>' }
function actions(d, e) { const ag = e.agreement, rent = d.charges.filter(c => c.status !== "void" && (c.amount_cents - c.paid_cents) > 0 && ag && c.request_id === "ag:" + ag.id);
  let h = '<div class="pvrow" style="margin-top:16px">';
  if (["draft", "rejected"].includes(e.status)) h += (!e.location_id ? '<label class="pvchk" style="flex-basis:100%"><input type="checkbox" id="pvvauth"' + (e.venue_authorized ? " checked" : "") + '><span>I confirm I’m authorized to hold this event at ' + E(e.venue_name || "this venue") + '.</span></label>' : '') + '<button class="pvbtn pk" data-act="pv-ev-submit" data-id="' + E(e.id) + '"' + (e.agreement_id ? "" : " disabled") + '>Submit for approval</button>';
  if (e.status === "submitted") h += '<span class="pvnote">Grooveville is reviewing your event. You’ll be notified.</span>';
  if (e.status === "approved") h += (rent.length ? '<a class="pvbtn pk" href="#rentals/pay">Pay ' + $m(rent.reduce((a, c) => a + c.amount_cents - c.paid_cents, 0)) + ' (rental / deposit)</a>' : '') + '<button class="pvbtn pk" data-act="pv-ev-publish" data-id="' + E(e.id) + '">Publish &amp; open ticket sales</button>';
  if (e.status === "published") h += '<button class="pvbtn" data-act="pv-ev-close" data-id="' + E(e.id) + '">Close ticket sales</button>';
  if (["published", "sales_closed", "completed"].includes(e.status)) h += '<a class="pvbtn" href="#host/event/' + E(e.id) + '/guests">Guests &amp; door team</a><a class="pvbtn" href="#host/event/' + E(e.id) + '/settlement">Settlement</a>';
  if (["approved", "published", "submitted"].includes(e.status)) h += '<a class="pvbtn" href="#e/' + E(e.slug) + (e.invite_code ? "?k=" + E(e.invite_code) : "") + '">Preview page</a>';
  return h + '</div>' }
function shareBox(e) { const url = evUrl(e.slug) + (e.visibility === "private" && e.invite_code ? "?k=" + e.invite_code : ""), link = e.visibility === "private" ? ORIGIN() + "/#e/" + e.slug + "?k=" + e.invite_code : url;
  return '<div class="pvpanel glass pvshare" style="margin-bottom:18px"><div class="qr">' + GVQR.svg(link, { label: "Event QR code" }) + '</div><div><div class="pvlbl">Share your event</div><p class="pvlink"><code>' + E(link) + '</code></p><div class="pvrow" style="margin-top:10px"><button class="pvbtn sm pk" data-act="pv-share" data-url="' + E(link) + '" data-title="' + E(e.title) + '">' + PV.ic("link") + 'Share / copy link</button><button class="pvbtn sm" data-act="pv-qr-dl" data-url="' + E(link) + '" data-slug="' + E(e.slug) + '">' + PV.ic("down") + 'Download QR</button></div><p class="pvnote" style="margin-top:8px">' + E(VIS[e.visibility]) + (e.visibility === "password" ? ". Share the password separately." : "") + '</p></div></div>' }
PV.acts["pv-qr-dl"] = t => { const s = GVQR.svg(t.dataset.url, { size: 1024 }), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([s], { type: "image/svg+xml" })); a.download = "grooveville-" + t.dataset.slug + "-qr.svg"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 500) };
PV.acts["pv-offer"] = async t => { const fee = t.dataset.arr === "ticketing" ? "\n\n" + (Number(t.dataset.feeBps) / 100).toFixed(2) + "% of paid ticket revenue after refunds and chargebacks. " + (Number(t.dataset.buyerBps) ? "Buyers pay a 3.5% processing fee." : "Stripe processing is deducted separately.") : ""; if (!confirm("Choose " + (ARR[t.dataset.arr] || t.dataset.arr) + "?\n\nThese terms are locked for this event once accepted. Grooveville still has to approve the event, and both parties sign the agreement before tickets go on sale." + fee)) return; await PV.api("host/event/accept", { id: t.dataset.id, arrangement: t.dataset.arr, ticketingFeeBps: Number(t.dataset.feeBps), buyerProcessingBps: Number(t.dataset.buyerBps || 0), agree: true }); PV.toast("Terms accepted"); PV.refresh() };
PV.acts["pv-ev-submit"] = async t => { const c = document.getElementById("pvvauth"); await PV.api("host/event/submit", { id: t.dataset.id, venueAuthorized: c ? c.checked : undefined }); PV.toast("Submitted to Grooveville"); PV.refresh() };
PV.acts["pv-ev-publish"] = async t => { try { await PV.api("host/event/publish", { id: t.dataset.id }); PV.toast("Published. Tickets are on sale.") } catch (e) { if (e.j && e.j.code === "rental") { PV.toast(e.message); location.hash = "#rentals/pay"; return } throw e } PV.refresh() };
PV.acts["pv-ev-close"] = async t => { if (!confirm("Close ticket sales now? This can’t be undone from here.")) return; await PV.api("host/event/close", { id: t.dataset.id }); PV.refresh() };
/* ---------- guests, staff ---------- */
async function guests(d, e) { const j = await PV.api("host/event/guests?id=" + encodeURIComponent(e.id));
  return '<a class="pvprice" href="#host/event/' + E(e.id) + '" style="text-decoration:none">‹ ' + E(e.title) + '</a><h2 style="margin:10px 0 16px">Guests</h2><div class="pvstats">' + [["ticket", j.tickets.length, "Tickets"], ["check", j.tickets.filter(t => t.checked_in_at).length, "Checked in"], ["cash", $m(j.orders.reduce((a, o) => a + o.total_cents - o.refunded_cents, 0)), "Net sales"], ["shield", j.tickets.filter(t => t.status !== "valid").length, "Void"]].map(([i, v, l]) => '<div class="pvstat">' + PV.ic(i) + '<div><b>' + v + '</b><small>' + l + '</small></div></div>').join("") + '</div>' +
    '<div class="pvgrid pvg2" style="margin-top:18px"><div class="pvpanel"><div class="pvph"><h3>Door team</h3><a class="pvbtn sm" href="#checkin/' + E(e.id) + '">' + PV.ic("scan") + 'Open check-in</a></div><p class="pvnote" style="margin:4px 0 10px">People you add can scan tickets for this event only. They need to sign in to Grooveville once first.</p><form class="pvrow" onsubmit="return false"><input class="pvin" id="pvstaff" type="email" placeholder="Email" style="flex:1"><button class="pvbtn pk" data-act="pv-staff-add" data-id="' + E(e.id) + '">Add</button></form><div class="pvlist" style="margin-top:10px">' + j.staff.map(s => '<div class="pvli"><div><b>' + E(s.email) + '</b></div><button class="pvbtn sm" data-act="pv-staff-del" data-id="' + E(e.id) + '" data-uid="' + E(s.uid) + '">Remove</button></div>').join("") + '</div></div>' +
    '<div class="pvpanel"><h3>Promo codes</h3>' + (j.promos.length ? '<div class="pvlist">' + j.promos.map(p => '<div class="pvli"><div><b>' + E(p.code) + '</b><small>' + (p.kind === "pct" ? p.value / 100 + "% off" : $m(p.value) + " off") + ' · used ' + p.used + (p.max_uses ? "/" + p.max_uses : "") + '</small></div></div>').join("") + '</div>' : '<p class="muted">None.</p>') + '</div></div>' +
    '<div class="pvpanel" style="margin-top:18px"><div class="pvph"><h3>Guest list</h3><button class="pvbtn sm" data-act="pv-guests-csv" data-id="' + E(e.id) + '">' + PV.ic("down") + 'CSV</button></div><div class="pvtblw"><table class="pvtbl"><thead><tr><th>Guest</th><th>Ticket</th><th>Code</th><th>Status</th></tr></thead><tbody>' + j.tickets.map(t => '<tr><td>' + E(t.attendee) + '<br><small class="muted">' + E(t.email) + '</small></td><td>' + E(t.type || "") + '</td><td><code>' + E(t.code) + '</code></td><td>' + (t.status !== "valid" ? '<span class="pvpill bad">' + E(t.status) + '</span>' : t.checked_in_at ? '<span class="pvpill ok">In ' + PV.dt(t.checked_in_at) + '</span>' : '<span class="pvpill">Not yet</span>') + '</td></tr>').join("") + '</tbody></table></div></div>' }
PV.acts["pv-staff-add"] = async t => { await PV.api("host/event/staff", { id: t.dataset.id, email: document.getElementById("pvstaff").value }); PV.refresh() };
PV.acts["pv-staff-del"] = async t => { await PV.api("host/event/staff", { id: t.dataset.id, remove: t.dataset.uid }); PV.refresh() };
PV.csv = (name, rows) => { const s = rows.map(r => r.map(c => { c = String(c == null ? "" : c); if (/^[=+\-@]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c }).join(",")).join("\n"), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([s], { type: "text/csv" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 500) };
PV.acts["pv-guests-csv"] = async t => { const j = await PV.api("host/event/guests?id=" + encodeURIComponent(t.dataset.id)); PV.csv("guests.csv", [["Guest", "Email", "Ticket", "Code", "Status", "Checked in"]].concat(j.tickets.map(x => [x.attendee, x.email, x.type, x.code, x.status, x.checked_in_at || ""]))) };
/* ---------- host earnings and settlement reports ---------- */
PV.settleTable = (c, earningsLabel = "Host earnings") => '<div class="pvcalc">' + [["Gross ticket sales", c.gross], ["Refunds", -c.refunds], ["Chargebacks", -c.chargebacks], ...(c.buyerProcessing ? [["Buyer processing collected, net", -c.buyerProcessing]] : []), ["Stripe fees deducted from host", -(c.hostFees ?? c.fees)]].map(([l, v]) => '<div><span>' + l + '</span><span class="pvmoney">' + PV.m(v) + '</span></div>').join("") + '<div class="tot"><span>Net ticket sales</span><span>' + PV.m(c.netSales) + '</span></div>' +
  '<div class="sub"><span>' + E(c.grooveLabel || "Grooveville share") + '</span><span>' + PV.m(-c.grooveShare) + '</span></div>' + (c.adjustments || []).map(a => '<div class="sub"><span>' + (a.kind === "charge" ? "Charge" : "Credit") + (a.label || a.reason ? ": " + E(a.label || a.reason) : "") + '</span><span>' + PV.m(a.kind === "charge" ? -a.cents : a.cents) + '</span></div>').join("") +
  '<div class="tot"><span>' + E(earningsLabel) + '</span><span>' + PV.m(c.hostShare) + '</span></div><div class="sub"><span>Already paid</span><span>' + PV.m(c.paidOut) + '</span></div><div class="tot"><span>Outstanding</span><span>' + PV.m(c.outstanding) + '</span></div></div>' + (c.outstanding < 0 ? '<p class="pvnote" style="color:#f6dc9f;margin-top:8px">Ticket revenue is below the minimum guarantee (or charges exceed earnings), so ' + PV.$(-c.outstanding) + ' is owed to Grooveville. Grooveville settles this with the host directly, for example from the deposit, as the agreement allows.</p>' : '') + (c.openDisputes ? '<p class="pvnote" style="color:#f6dc9f">' + c.openDisputes + ' payment dispute(s) open. Settlement waits until they’re resolved.</p>' : '');
async function settlement(e) {
  const s = await PV.api("settlement?event=" + encodeURIComponent(e.id));
  const c = s.calc, final = s.finalizedHostShare != null;
  const share = c.terms.arrangement === "share"
    ? '<p class="pvnote">Contractual host share before deductions: ' + (100 - c.terms.shareBps / 100) + '%.</p>'
    : '';
  const counts = s.ticketTypes.length ? '<dl class="pvcalc">' + s.ticketTypes.map(t =>
    '<div><dt>' + E(t.name) + '</dt><dd>' + E(t.quantity) + '</dd></div>').join("") + '</dl>' : '<p class="muted">No tickets issued yet.</p>';
  const payments = s.payments.length ? '<div class="pvlist">' + s.payments.map(p =>
    '<div class="pvli"><b>' + $m(p.amount) + '</b><small>' + E(PV.date(p.date)) + '</small></div>').join("") + '</div>' :
    '<p class="muted">No host payments recorded.</p>';
  return '<a class="pvprice" href="#host/event/' + E(e.id) + '">‹ ' + E(e.title) + '</a>' +
    '<div class="pvph" style="margin:10px 0 16px"><h2>Earnings report</h2><span class="pvpill">' + E((SET[s.state] || [s.state])[0]) + '</span></div>' +
    '<div class="pvgrid pvg2"><div class="pvpanel"><h3>' + E(ARR[c.terms.arrangement] || "") + '</h3>' + share +
    PV.settleTable(c, final ? "Finalized host earnings" : "Estimated host earnings") +
    '</div><div class="pvgrid"><div class="pvpanel"><h3>Tickets by type</h3><p class="pvnote">' + c.tickets + ' issued · ' + c.activeTickets + ' after fully refunded orders</p>' + counts +
    '</div><div class="pvpanel"><h3>Recorded host payments</h3>' + payments + '</div></div></div>';
}
function earnings(d) {
  const events = d.events.filter(e => ["published", "sales_closed", "completed", "canceled"].includes(e.status));
  return '<h2 style="margin-bottom:16px">Earnings</h2><div class="pvpanel"><h3>Your event reports</h3>' +
    '<p class="pvnote">Grooveville processes guest payments and records host settlements after payment is made outside the site.</p>' +
    (events.length ? '<div class="pvlist">' + events.map(e => '<a class="pvq" href="#host/event/' + E(e.id) + '/settlement">' +
      PV.ic("chart") + '<span><b>' + E(e.title) + '</b><small>' + E(when(e.start)) +
      (e.sales ? ' · ' + e.sales.tickets + ' tickets · ' + $m(e.sales.gross - e.sales.refunds) + ' after refunds' : '') +
      '</small></span></a>').join("") + '</div>' : '<p class="muted">No event reports yet.</p>') + '</div>';
}
})();
