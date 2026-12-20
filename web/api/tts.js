const DEFAULT_ALLOWED_ORIGINS = [
  "https://thegit-69-pharma-vision.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];

function isAllowedOrigin(origin, hostHeader) {
  if (!origin) return true;
  const configured = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured]).has(origin)) return true;
  if (hostHeader) {
    try {
      return new URL(origin).host === hostHeader;
    } catch {
      return false;
    }
  }
  return false;
}

export default async function handler(req, res) {
  const origin = req.headers?.origin;
  const host = req.headers?.host;
  if (origin && isAllowedOrigin(origin, host)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const { text, lang = "en" } = req.query;

  if (!text || !text.trim()) {
    return res.status(400).send("Missing text parameter");
  }

  try {
    const gUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
      text
    )}&tl=${encodeURIComponent(lang)}&client=tw-ob`;

    const gRes = await fetch(gUrl, {
      headers: {
        Referer: "https://translate.google.com/",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });

    if (!gRes.ok) {
      return res.status(gRes.status).send("Failed to fetch audio from Google TTS");
    }

    const arrayBuffer = await gRes.arrayBuffer();
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error("[TTS Serverless Function Error]:", err);
    return res.status(500).send(err.message || "Internal server error");
  }
}
