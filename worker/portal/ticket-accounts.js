import { J, all, one, run, sha256, rid, clean, limited, mail } from "./core.js";

import { localNow } from "./ent.js";

const cookie = "__Host-gv-tickets";
const token = () => crypto.randomUUID() + crypto.randomUUID();
const validToken = value => /^[\da-f-]{72}$/.test(value);
const cookieHeader = (value, seconds) => cookie + "=" + value + "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" + seconds;
const confirmed = "'paid','partially_refunded'";
const publicEvent = "e.visibility='public' AND e.status IN ('published','sales_closed','completed')";
const eligible = "EXISTS (SELECT 1 FROM tickets t WHERE t.order_id=o.id AND t.status='valid')";

export async function ticketAccountsApi(C) {
  const { D, req, env, p, b, ip, url } = C;
  const action = p.slice("/api/p/ticket-account/".length), post = req.method === "POST", now = Date.now();
  if (post && req.headers.get("origin") !== url.origin) return J({ error: "Open this form on Grooveville." }, 403);

  if (post && action === "send") {
    const email = clean(b.email, 254).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return J({ error: "Enter the email address on your ticket." }, 400);
    if (!env.RESEND_API_KEY || !env.MAIL_FROM) return J({ error: "Email sign-in is temporarily unavailable. Use your original ticket link." }, 503);
    if (await limited(D, "ticket-login-ip:" + ip, 12, 900)) return J({ error: "Try again in a few minutes." }, 429);
    if (await limited(D, "ticket-login-email:" + await sha256(email), 3, 900)) return J({ ok: true });
    if (await one(D, "SELECT id FROM orders WHERE lower(email)=? AND status IN (" + confirmed + ") LIMIT 1", email)) {
      const code = token();
      await run(D, "DELETE FROM ticket_access WHERE expires < ?", now);
      await run(D, "INSERT INTO ticket_access VALUES (?,?,'link',?)", await sha256(code), email, now + 15 * 60000);
      const origin = "https://" + (env.SITE_HOST || "grooveville.org");
      if (!await mail(env, email, "Your Grooveville ticket sign-in link", "Open your ticket wallet: " + origin + "/#my-tickets?key=" + code + "\n\nThis single-use link expires in 15 minutes.", C.fetcher)) {
        console.error("ticket_login_email_failed");
      }
    }
    return J({ ok: true });
  }

  if (post && action === "verify") {
    const code = String(b.key || "");
    const link = validToken(code) && await one(D, "DELETE FROM ticket_access WHERE hash=? AND kind='link' AND expires>? RETURNING email", await sha256(code), now);
    if (!link) return J({ error: "This sign-in link has expired or was already used. Request a new one." }, 400);
    const session = token(), lifetime = 30 * 86400;
    await D.batch([
      D.prepare("INSERT OR IGNORE INTO ticket_accounts (email,id) VALUES (?,?)").bind(link.email, rid(24)),
      D.prepare("INSERT INTO ticket_access VALUES (?,?,'session',?)").bind(await sha256(session), link.email, now + lifetime * 1000)
    ]);
    return J({ ok: true }, 200, { "set-cookie": cookieHeader(session, lifetime) });
  }

  const session = (req.headers.get("cookie") || "").split(/;\s*/).find(value => value.startsWith(cookie + "="))?.slice(cookie.length + 1);
  const hash = session && validToken(session) && await sha256(session);
  const account = hash && await one(D, "SELECT a.* FROM ticket_access s JOIN ticket_accounts a ON a.email=s.email WHERE s.hash=? AND s.kind='session' AND s.expires>?", hash, now);
  if (!account) return J({ error: "Sign in to your ticket wallet." }, 401);
  if (post && action === "logout") {
    await run(D, "DELETE FROM ticket_access WHERE hash=?", hash);
    return J({ ok: true }, 200, { "set-cookie": cookieHeader("", 0) });
  }
  if (post && action === "profile") {
    const nickname = clean(b.nickname, 32);
    await run(D, "UPDATE ticket_accounts SET nickname=?,share_history=? WHERE email=?", nickname, nickname && b.history === true ? 1 : 0, account.email);
    return J({ ok: true });
  }
  if (req.method === "GET" && action === "wallet") {
    const orders = await all(D, "SELECT o.id,o.view_token,e.title,e.start,e.end,o.qty FROM orders o JOIN events e ON e.id=o.event_id WHERE lower(o.email)=? AND o.status IN (" + confirmed + ") ORDER BY e.start DESC LIMIT 200", account.email);
    return J({ orders, profile: { nickname: account.nickname, history: !!account.share_history } });
  }
  if (req.method === "GET" && action === "guests") {
    const event = await one(D, "SELECT e.id FROM events e JOIN orders o ON o.event_id=e.id WHERE e.slug=? AND " + publicEvent + " AND lower(o.email)=? AND o.status IN (" + confirmed + ") AND " + eligible + " LIMIT 1", url.searchParams.get("event"), account.email);
    if (!event) return J({ error: "This guest list is available to ticket holders." }, 403);
    const guests = await all(D, "SELECT DISTINCT a.id,a.nickname,a.share_history FROM ticket_accounts a JOIN orders o ON lower(o.email)=a.email WHERE o.event_id=? AND a.nickname<>'' AND o.status IN (" + confirmed + ") AND " + eligible + " ORDER BY a.nickname LIMIT 200", event.id);
    const profile = guests.find(g => g.id === url.searchParams.get("guest"));
    const history = profile?.share_history ? await all(D, "SELECT DISTINCT e.title,e.slug,e.start FROM events e JOIN orders o ON o.event_id=e.id JOIN ticket_accounts a ON a.email=lower(o.email) JOIN tickets t ON t.order_id=o.id WHERE a.id=? AND " + publicEvent + " AND e.end<? AND o.status IN (" + confirmed + ") AND t.status='valid' AND t.checked_in_at IS NOT NULL ORDER BY e.start DESC LIMIT 100", profile.id, localNow(C.S.tz)) : [];
    return J({ guests: guests.map(g => ({ id: g.id, nickname: g.nickname })), profile: profile ? { nickname: profile.nickname, history } : null });
  }
  return J({ error: "Not found" }, 404);
}
