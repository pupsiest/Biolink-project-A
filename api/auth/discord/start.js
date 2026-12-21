// Step 1 of "Connect Discord": your dashboard calls this with the user's login token.
// It checks who they are, then hands back a Discord link that carries a signed, 10-minute "state".
const crypto = require("crypto");
const SB = "https://uwrsexlsvnpsinalrmhh.supabase.co";
const KEY = "sb_publishable_fm3p224QeKuKU6tj9a1ncw_tteGTgCp";
const REDIRECT = "https://needy.cc/api/auth/discord/callback";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const missing = ["DISCORD_CLIENT_ID", "STATE_SECRET"].filter(k => !process.env[k]);
    if (missing.length) return res.status(500).json({ error: "Server is missing: " + missing.join(", ") });

    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Log in first" });
    const u = await fetch(SB + "/auth/v1/user", { headers: { apikey: KEY, Authorization: "Bearer " + token } });
    if (!u.ok) return res.status(401).json({ error: "Log in first" });
    const { id } = await u.json();

    const body = Buffer.from(JSON.stringify({ u: id, e: Date.now() + 10 * 60 * 1000, n: crypto.randomBytes(8).toString("hex") })).toString("base64url");
    const sig = crypto.createHmac("sha256", process.env.STATE_SECRET).update(body).digest("base64url");
    const url = "https://discord.com/oauth2/authorize?" + new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      response_type: "code",
      redirect_uri: REDIRECT,
      scope: "identify",
      state: body + "." + sig,
    });
    res.json({ url });
  } catch (e) {
    res.status(500).json({ error: "Couldn't start Discord connect" });
  }
};
