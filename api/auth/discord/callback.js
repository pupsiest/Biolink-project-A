// Step 2: Discord sends the user back here with a one-time "code".
const crypto = require("crypto");
const SB = "https://uwrsexlsvnpsinalrmhh.supabase.co";
const REDIRECT = "https://needy.cc/api/auth/discord/callback";

const back = (res, tail) => { res.statusCode = 302; res.setHeader("Location", "/" + (tail || "")); res.end(); };

// Temporary: show which step failed
const fail = (res, why) => {
  console.error("Discord connect failed:", why);
  res.statusCode = 500;
  res.setHeader("Content-Type", "text/plain");
  res.end("Discord connect failed at: " + why);
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const { code, state, error } = req.query;
    if (error || !code || !state) return back(res, "?discord=cancelled");
    if (!process.env.STATE_SECRET) return fail(res, "STATE_SECRET is missing");

    const [body, sig] = String(state).split(".");
    const want = crypto.createHmac("sha256", process.env.STATE_SECRET).update(body || "").digest("base64url");
    const a = Buffer.from(sig || ""), b = Buffer.from(want);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return fail(res, "state signature");
    const st = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!st.u || Date.now() > st.e) return back(res, "?discord=expired");

    const tr = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
                client_id: (process.env.DISCORD_CLIENT_ID || "").trim(),
        client_secret: (process.env.DISCORD_CLIENT_SECRET || "").trim(),
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: REDIRECT,
      }),
    });
        if (!tr.ok) return fail(res, "Discord token " + tr.status +
      " | ID " + process.env.DISCORD_CLIENT_ID +
      " | secret length " + (process.env.DISCORD_CLIENT_SECRET || "").trim().length);
    const tok = await tr.json();
    const ur = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: "Bearer " + tok.access_token } });
    if (!ur.ok) return fail(res, "Discord user " + ur.status);
    const du = await ur.json();

    const SVC = process.env.SUPABASE_SERVICE_KEY;
    if (!SVC) return fail(res, "SUPABASE_SERVICE_KEY is missing");
    const up = await fetch(SB + "/rest/v1/profiles?id=eq." + encodeURIComponent(st.u) + "&select=handle", {
      method: "PATCH",
      headers: { apikey: SVC, Authorization: "Bearer " + SVC, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ discord_id: du.id, discord_name: du.global_name || du.username }),
    });
    if (!up.ok) return fail(res, "Supabase save " + up.status + " " + (await up.text()));
    const rows = await up.json();
    if (!rows.length) return fail(res, "no profile matched your user id");
    return back(res, "#edit=" + encodeURIComponent(rows[0].handle));
  } catch (e) {
    return fail(res, "crash: " + e.message);
  }
};
