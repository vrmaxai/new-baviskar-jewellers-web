// Vercel Serverless Function — 15-Minute Cached Live Gold & Silver Rate Proxy
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=300");
  res.setHeader("Content-Type", "application/json");

  const apiUrl = process.env.GOLD_API_URL;
  const apiKey = process.env.GOLD_API_KEY;

  // Agar abhi external paid/free API link set nahi hai toh Supabase Admin Rates use honge
  if (!apiUrl) {
    return res.status(200).json({
      isLive: false,
      source: "admin_settings",
      updatedAt: "Showroom Verified Rate"
    });
  }

  try {
    const headers = { Accept: "application/json" };
    if (apiKey) {
      headers["x-access-token"] = apiKey;
      headers["Authorization"] = `Bearer ${apiKey}`;
    }

    const response = await fetch(apiUrl, { headers });
    if (!response.ok) {
      throw new Error("External rate API returned " + response.status);
    }

    const data = await response.json();
    const gold24k = Number(data.gold24k || data.price_gram_24k * 10 || 0);
    const gold22k = Number(data.gold22k || data.price_gram_22k * 10 || Math.round(gold24k * 0.916));
    const gold18k = Number(data.gold18k || data.price_gram_18k * 10 || Math.round(gold24k * 0.75));
    const silver1kg = Number(data.silver1kg || 0);

    if (!gold24k) {
      return res.status(200).json({
        isLive: false,
        source: "admin_settings",
        updatedAt: "Showroom Verified Rate"
      });
    }

    return res.status(200).json({
      isLive: true,
      gold24k: Math.round(gold24k),
      gold22k: Math.round(gold22k),
      gold18k: Math.round(gold18k),
      silver1kg: silver1kg ? Math.round(silver1kg) : null,
      updatedAt: "Live • Auto-sync 15m"
    });
  } catch (err) {
    return res.status(200).json({
      isLive: false,
      source: "admin_settings",
      updatedAt: "Showroom Verified Rate"
    });
  }
};
