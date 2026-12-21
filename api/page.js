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
    const sel = "select=handle,display_name,pfp_url,banned,bio:page->>bio&limit=1";
    let rows = await q("profiles?handle=eq." + encodeURIComponent(h) + "&" + sel);
    if (!rows.length) {
      const x = await q("handles?handle=eq." + encodeURIComponent(h) + "&select=user_id&limit=1");
      if (x.length) rows = await q("profiles?id=eq." + x[0].user_id + "&" + sel);
    }
    const p = rows[0];
    if (p && !p.banned) {
      const name = p.display_name || p.handle;
      const title = name + " (@" + h + ") · needy";
      const desc = (p.bio || "come see my little corner of the internet").slice(0, 200);
      const img = p.pfp_url && /^https:\/\//.test(p.pfp_url) ? p.pfp_url : "";
      const tags =
        '<meta name="description" content="' + esc(desc) + '">' +
        '<meta property="og:type" content="profile"><meta property="og:site_name" content="needy">' +
        '<meta property="og:title" content="' + esc(title) + '">' +
        '<meta property="og:description" content="' + esc(desc) + '">' +
        '<meta property="og:url" content="https://' + esc(host) + "/" + encodeURIComponent(h) + '">' +
        (img ? '<meta property="og:image" content="' + esc(img) + '">' : "") +
        '<meta name="twitter:card" content="' + (img ? "summary" : "summary") + '">' +
        '<meta name="twitter:title" content="' + esc(title) + '">' +
        '<meta name="twitter:description" content="' + esc(desc) + '">' +
        (img ? '<meta name="twitter:image" content="' + esc(img) + '">' : "");
      html = html.replace(/<title>[\s\S]*?<\/title>/, "<title>" + esc(title) + "</title>" + tags);
    }
  } catch (e) { /* fall back to the plain page */ }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  res.status(200).send(html);
};
