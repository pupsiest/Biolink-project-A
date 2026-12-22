// Serves your normal index.html for /handle, with the page's name, bio and picture
// added as share-preview tags so Discord, iMessage, Twitter etc. show a nice card.
const SB = "https://uwrsexlsvnpsinalrmhh.supabase.co";
const KEY = "sb_publishable_fm3p224QeKuKU6tj9a1ncw_tteGTgCp";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

module.exports = async (req, res) => {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  let h = String(req.query.h || "").toLowerCase();
  let html = await (await fetch("https://" + host + "/index.html")).text();
  try {
    const q = async path => {
      const r = await fetch(SB + "/rest/v1/" + path, { headers: { apikey: KEY, Authorization: "Bearer " + KEY } });
      return r.ok ? r.json() : [];
    };
    const sel = "select=handle,display_name,pfp_url,banned,bio:page->>bio,accent:page->>accent,share:page->share,bgurl:page->bgm->>url,bgkind:page->bgm->>kind,adult:page->>adult&limit=1";
    let rows = await q("profiles?handle=eq." + encodeURIComponent(h) + "&" + sel);
    if (!rows.length) {
      // an extra handle: use ITS OWN picture, color, bio and share settings
      const hsel = "select=handle,user_id,display_name,pfp_url,bio:page->>bio,accent:page->>accent,share:page->share,bgurl:page->bgm->>url,bgkind:page->bgm->>kind,adult:page->>adult&limit=1";
      const hr = await q("handles?handle=eq." + encodeURIComponent(h) + "&" + hsel);
      if (hr.length) {
        const own = await q("profiles?id=eq." + hr[0].user_id + "&" + sel);
        const o = own[0] || {};
        const hp = hr[0];
        const empty = !hp.accent && !hp.share && !hp.bio && !hp.pfp_url;
        rows = [empty ? Object.assign({}, o, { handle: h }) : Object.assign({}, hp, { banned: o.banned, pfp_url: hp.pfp_url || o.pfp_url, display_name: hp.display_name || o.display_name })];
      }
    }
    const p = rows[0];
    if (p && !p.banned && p.adult !== "true") {
      const sh = p.share && typeof p.share === "object" ? p.share : {};
      const hex = c => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "");
      const https = u => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");
      const name = p.display_name || p.handle;
      const title = String(sh.title || "").trim().slice(0, 70) || name + " (@" + h + ") · whiny";
      const desc = (String(sh.desc || "").trim() || p.bio || "come see my little corner of the internet").slice(0, 200);
      const color = hex(sh.col) || hex(p.accent) || "#f8cfed";
      let img = "";
      if (sh.img === "bg") img = p.bgkind === "image" ? https(p.bgurl) : "";
      else if (sh.img !== "none") img = https(p.pfp_url);
      const card = img && sh.big ? "summary_large_image" : "summary";
      const tags =
        '<meta name="description" content="' + esc(desc) + '">' +
        '<meta name="theme-color" content="' + color + '">' +
        '<meta property="og:type" content="profile"><meta property="og:site_name" content="whiny">' +
        '<meta property="og:title" content="' + esc(title) + '">' +
        '<meta property="og:description" content="' + esc(desc) + '">' +
        '<meta property="og:url" content="https://' + esc(host) + "/" + encodeURIComponent(h) + '">' +
        (img ? '<meta property="og:image" content="' + esc(img) + '">' : "") +
        '<meta name="twitter:card" content="' + card + '">' +
        '<meta name="twitter:title" content="' + esc(title) + '">' +
        '<meta name="twitter:description" content="' + esc(desc) + '">' +
        (img ? '<meta name="twitter:image" content="' + esc(img) + '">' : "");
      html = html.replace(/<title>[\s\S]*?<\/title>/, "<title>" + esc(title) + "</title>" + tags);
    }
  } catch (e) { /* fall back to the plain page */ }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.status(200).send(html);
};
