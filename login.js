// api/login.js : log in with any handle you own (main, extra or changed)
const SB = "https://uwrsexlsvnpsinalrmhh.supabase.co";
// public key (same one as index.html), so Supabase checks the CAPTCHA on password logins
const PUBLIC_KEY = "sb_publishable_fm3p224QeKuKU6tj9a1ncw_tteGTgCp";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const bad = (msg) => res.status(400).json({ error: msg || "Wrong handle or password." });
  try {
    if (req.method !== "POST") return res.status(405).end();
    const handle = String((req.body || {}).handle || "").toLowerCase();
    const password = String((req.body || {}).password || "");
    const captcha = String((req.body || {}).captchaToken || "");
    if (!/^[a-z0-9_!^-]{1,20}$/.test(handle) || !password) return bad();

    const KEY = process.env.SUPABASE_SERVICE_KEY;
    const h = { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" };
    const get = async (path) => (await fetch(SB + path, { headers: h })).json();
    const q = "?handle=eq." + encodeURIComponent(handle);

    let [row] = await get("/rest/v1/profiles" + q + "&select=id");
    let id = row && row.id;
    if (!id) {
      [row] = await get("/rest/v1/handles" + q + "&select=user_id");
      id = row && row.user_id;
    }
    if (!id) return bad();

    const user = await get("/auth/v1/admin/users/" + id);
    const r = await fetch(SB + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: PUBLIC_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password, gotrue_meta_security: { captcha_token: captcha } }),
    });
    const t = await r.json();
    if (!r.ok) return bad(/banned/i.test(JSON.stringify(t)) ? "This account has been banned." : null);
    res.status(200).json({ access_token: t.access_token, refresh_token: t.refresh_token });
  } catch (e) {
    console.error("login:", e.message);
    bad("Couldn't log in. Try again.");
  }
};
