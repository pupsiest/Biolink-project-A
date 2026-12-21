// Step 2: Discord sends the user back here with a one-time "code".
// We check the signed state, swap the code for the user's Discord info, and save it on their profile.
const crypto = require("crypto");
const SB = "https://uwrsexlsvnpsinalrmhh.supabase.co";
const REDIRECT = "https://needy.cc/api/auth/discord/callback";

const back = (res, tail) => { res.statusCode = 302; res.setHeader("Location", "/" + (tail || "")); res.end(); };

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const { code, state, error } = req.query;
    if (error || !code || !state) return back(res, "?discord=cancelled");

    const [body, sig] = String(state).split(".");
    const want = crypto.createHmac("sha256", process.env.STATE_SECRET || "").update(body || "").digest("base64url");
    const a = Buffer.from(sig || ""), b = Buffer.from(want);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return back(res, "?discord=error");
    const st = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!st.u || Date.now() > st.e) return back(res, "?discord=expired");

    const tr = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: REDIRECT,
      }),
    });
    if (!tr.ok) return back(res, "?discord=error");
    const tok = await tr.json();

    const ur = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: "Bearer " + tok.access_token } });
    if (!ur.ok) return back(res, "?discord=error");
    const du = await ur.json();

    const SVC = process.env.SUPABASE_SERVICE_KEY;
    const up = await fetch(SB + "/rest/v1/profiles?id=eq." + encodeURIComponent(st.u) + "&select=handle", {
      method: "PATCH",
      headers: { apikey: SVC, Authorization: "Bearer " + SVC, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ discord_id: du.id, discord_name: du.global_name || du.username }),
    });
    const rows = up.ok ? await up.json() : [];
    if (!rows.length) return back(res, "?discord=error");
    return back(res, "#edit=" + encodeURIComponent(rows[0].handle));
  } catch (e) {
    return back(res, "?discord=error");
  }
};
