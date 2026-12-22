// Step 2: Discord sends the user back here with a one-time "code".
const crypto = require("crypto");
const SB = "https://uwrsexlsvnpsinalrmhh.supabase.co";
const REDIRECT = "https://needy.cc/api/auth/discord/callback";

const back = (res, tail) => { res.statusCode = 302; res.setHeader("Location", "/" + (tail || "")); res.end(); };

// Log the reason privately, show visitors the normal message
const fail = (res, why) => {
  console.error("Discord connect failed:", why);
  back(res, "?discord=error");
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
      headers: { "
