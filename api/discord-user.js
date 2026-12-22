export default async function handler(req, res) {
  const id = String(req.query.id || "");
  if (!/^\d{15,22}$/.test(id)) return res.status(400).json({ error: "bad id" });
  const r = await fetch("https://discord.com/api/v10/users/" + id, {
    headers: { Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN },
  });
  if (!r.ok) return res.status(r.status).json({ error: "lookup failed" });
  const u = await r.json();
  const img = (kind, hash) => hash
    ? `https://cdn.discordapp.com/${kind}/${id}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=512`
    : null;
  res.setHeader("Cache-Control", "s-maxage=300");
  res.json({
    username: u.username,
    name: u.global_name || u.username,
    avatar: img("avatars", u.avatar),
    banner: img("banners", u.banner),
    color: u.accent_color != null ? "#" + u.accent_color.toString(16).padStart(6, "0") : null,
  });
}
