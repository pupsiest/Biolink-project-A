// Roblox profile + avatar proxy for the needy.cc widget (Roblox blocks direct browser requests).
const J = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(r.status); return r.json(); };

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  try {
    const u = String(req.query.u || "").trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(u) && !/^\d{1,12}$/.test(u)) return res.status(400).json({ error: "bad username" });
    let id;
    if (/^\d+$/.test(u)) id = +u;
    else {
      const r = await J("https://users.roblox.com/v1/usernames/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usernames: [u], excludeBannedUsers: true }) });
      if (!r.data || !r.data.length) return res.status(404).json({ error: "not found" });
      id = r.data[0].id;
    }
    const wantItems = req.query.items === "1";
    const [user, thumb, wear] = await Promise.all([
      J(`https://users.roblox.com/v1/users/${id}`),
      J(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${id}&size=420x420&format=Png&isCircular=false`),
      J(`https://avatar.roblox.com/v1/users/${id}/currently-wearing`),
    ]);
    const ids = (wear.assetIds || []).slice(0, 30);
    const det = await Promise.all(ids.map(a => J(`https://economy.roblox.com/v2/assets/${a}/details`).catch(() => null)));
    const items = det.map((d, i) => d && { id: ids[i], name: d.Name, price: d.PriceInRobux, type: d.AssetTypeId, sale: !!d.IsForSale, limited: !!(d.IsLimited || d.IsLimitedUnique) }).filter(Boolean);
    // accessories only (hat, hair, face, neck, shoulder, front, back, waist), 5 max, one per slot first
    const ORDER = [41, 8, 57, 58, 42, 43, 44, 45, 46, 47];
    const groups = ORDER.map(t => items.filter(i => i.type === t)).filter(g => g.length);
    const pick = [];
    for (let r = 0; pick.length < 5 && groups.some(g => g[r]); r++) groups.forEach(g => { if (g[r] && pick.length < 5) pick.push(g[r]); });
    const thumbs = {};
    if (wantItems && pick.length) {
      const t = await J(`https://thumbnails.roblox.com/v1/assets?assetIds=${pick.map(i => i.id).join(",")}&size=150x150&format=Png`).catch(() => ({ data: [] }));
      (t.data || []).forEach(x => { thumbs[x.targetId] = x.imageUrl; });
    }
    const priced = i => i.sale && i.price > 0;
    res.json({
      id, username: user.name, display: user.displayName,
      avatar: (thumb.data && thumb.data[0] && thumb.data[0].imageUrl) || null,
      total: items.filter(priced).reduce((n, i) => n + i.price, 0),
      count: items.length,
      items: wantItems ? pick.map(i => Object.assign({}, i, { img: thumbs[i.id] || null })) : undefined,
    });
  } catch (e) { res.status(502).json({ error: "roblox unavailable" }); }
};
