/* Groove Archive. Uses the existing portal DB and public image storage, not a new hosting service.
   Album records are separate from ticketing and payment records; imported events are never modified. */
import { J, one, all, run, now, rid, clean, pj, audit } from "./core.js";

import { publicArea, localNow } from "./ent.js";

const schema = `CREATE TABLE IF NOT EXISTS groove_archive (
  id TEXT PRIMARY KEY, event_id TEXT, title TEXT NOT NULL, event_date TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Event', photos TEXT NOT NULL DEFAULT '[]',
  flyer TEXT NOT NULL DEFAULT '', cover TEXT NOT NULL DEFAULT '', video TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, updated TEXT NOT NULL
)`;
let ready;
async function ensure(D) {
  if (!ready) ready = run(D, schema).catch(e => { ready = null; throw e; });
  await ready;
}
const imageKey = v => typeof v === "string" && /^portal\/pub\/[A-Za-z0-9._/-]{3,200}$/.test(v) && !v.includes("..");
function videoLink(v) {
  if (!v) return "";
  try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password && u.href.length <= 1000 ? u.href : null; } catch { return null; }
}
const categories = ["Event","Community","Behind the scenes","Collaboration"];
const row = a => ({ ...a, photos: pj(a.photos, []).filter(imageKey), featured: !!a.featured, published: !!a.published });
const safePublic = a => {
  const {id,title,event_date,location,description,category,photos,flyer,cover,video,featured,display_order}=row(a);
  return {id,title,event_date,location,description,category,photos,flyer,cover,video,featured,display_order};
};
const eventQuery = "SELECT e.id,e.title,e.start,e.end,e.venue_name,e.venue_address,e.description,e.flyer_key,e.visibility,e.status,l.address AS laddr FROM events e LEFT JOIN locations l ON l.id=e.location_id";
const area = e => publicArea(e.laddr || e.venue_address);
const desc = e => { const address=String(e.laddr||e.venue_address||"").trim(); let t=String(e.description||""); if(address){t=t.split(address).join(area(e));const street=address.split(",")[0].trim(); if(/^\d/.test(street))t=t.split(street).join(area(e));}return t; };
const query = "SELECT * FROM groove_archive ORDER BY event_date DESC, display_order ASC, id ASC";
export async function archiveApi(C) {
  const {D, u, p, req, b} = C;
  const manage = p === "/api/p/archive/manage";
  if (manage && (!u || !u.admin)) return J({error:"Grooveville administrators only"}, u ? 403 : 401);
  if (!manage && p !== "/api/p/archive") return J({error:"Not found"},404);
  await ensure(D);
  if (!manage && req.method === "GET") {
    const published=(await all(D,"SELECT * FROM groove_archive WHERE published=1 ORDER BY event_date DESC, display_order ASC, id ASC")).map(safePublic);
    const past=await all(D,eventQuery+" WHERE e.visibility='public' AND e.status IN ('published','sales_closed','completed') AND e.end<=? AND NOT EXISTS (SELECT 1 FROM groove_archive a WHERE a.event_id=e.id) ORDER BY e.start DESC LIMIT 100",localNow(C.S.tz));
    const gallery=await all(D,"SELECT g.event_id,g.key FROM host_gallery g JOIN events e ON e.id=g.event_id WHERE e.visibility='public' AND e.status IN ('published','sales_closed','completed') AND e.end<=? ORDER BY g.created DESC LIMIT 1000",localNow(C.S.tz));
    const recent=past.map(e=>{const photos=gallery.filter(g=>g.event_id===e.id).map(g=>g.key).filter(imageKey);return {id:"event-"+e.id,title:e.title,event_date:e.start.slice(0,10),location:area(e),description:desc(e),category:"Event",photos,flyer:imageKey(e.flyer_key)?e.flyer_key:"",cover:photos[0]||e.flyer_key||"",video:"",featured:false,display_order:0};});
    return J({albums:published.concat(recent).sort((a,b)=>b.event_date.localeCompare(a.event_date)||a.display_order-b.display_order)});
  }
  if (manage && req.method === "GET") {
    const events = (await all(D,eventQuery+" WHERE e.end<=? ORDER BY e.start DESC LIMIT 200",localNow(C.S.tz))).map(e=>({id:e.id,title:e.title,start:e.start,end:e.end,location:area(e),description:desc(e),flyer_key:e.flyer_key,visibility:e.visibility,status:e.status}));
    return J({albums:(await all(D,query)).map(row), events});
  }
  if (!manage || req.method !== "POST") return J({error:"Method not allowed"},405);
  const title=clean(b.title,160), date=clean(b.event_date,10);
  const dateValid=/^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;
  if (!title || !dateValid) return J({error:"A title and a valid event date are required"},400);
  const id=b.id ? clean(b.id,40) : rid(16);
  const old=b.id ? await one(D,"SELECT * FROM groove_archive WHERE id=?",id) : null;
  if(b.id && !old) return J({error:"Album not found"},404);
  const eventId=clean(b.event_id,80);
  const linked=eventId?await one(D,eventQuery+" WHERE e.id=?",eventId):null;
  if(eventId && (!linked || linked.end>localNow(C.S.tz))) return J({error:"Select an event that has ended"},400);
  const location=linked?area(linked):clean(b.location,240);
  const description=linked?desc({...linked,description:clean(b.description,5000)}):clean(b.description,5000);
  const photos=Array.isArray(b.photos)?[...new Set(b.photos)]:[];
  if(photos.length>100 || photos.some(k=>!imageKey(k))) return J({error:"Select up to 100 valid public photographs"},400);
  const flyer=clean(b.flyer,220), cover=clean(b.cover,220);
  if((flyer&&!imageKey(flyer))||(cover&&!imageKey(cover))||(cover&&!photos.includes(cover)&&cover!==flyer)) return J({error:"Choose a cover from the uploaded photographs or flyer"},400);
  const video=videoLink(b.video); if(video===null) return J({error:"Enter a valid HTTPS recap link"},400);
  const featured=b.featured===true?1:0, published=b.published===true?1:0;
  const order=Number.isSafeInteger(+b.display_order)?Math.max(0,Math.min(10000,+b.display_order)):0;
  const category=categories.includes(b.category)?b.category:"Event", at=now();
  if(old) {
    await run(D,"UPDATE groove_archive SET event_id=?, title=?, event_date=?, location=?, description=?, category=?, photos=?, flyer=?, cover=?, video=?, featured=?, published=?, display_order=?, updated=? WHERE id=?",
      eventId,title,date,location,description,category,JSON.stringify(photos),flyer,cover,video,featured,published,order,at,id);
  } else {
    await run(D,"INSERT INTO groove_archive (id,event_id,title,event_date,location,description,category,photos,flyer,cover,video,featured,published,display_order,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id,eventId,title,date,location,description,category,JSON.stringify(photos),flyer,cover,video,featured,published,order,at,at);
  }
  // Only album metadata is edited; no event, order, ticket, rental or payment mutation.
  try { await audit(D,u.uid,"archive_save","archive_album",id,{published:!!published,featured:!!featured}); } catch(e) { console.warn("archive audit",e); }
  return J({album:row(await one(D,"SELECT * FROM groove_archive WHERE id=?",id))});
}
