// ============================================================================
// NEW BAVISKAR JEWELLERS — INDIA MARKET LIVE GOLD & SILVER RATE API
// Source: api.gold-api.com (100% Free Lifetime, No API Key Required)
// Calibrated to Official India IBJA Benchmark (Ex-GST) + 15-Min Edge Cache
// ============================================================================

const TROY_OUNCE_IN_GRAMS = 31.1034768;

// India Market Parity Adjustment (Customs Duty + Local Bullion/IBJA Premium, Ex-GST)
// Note: Website ke GST Calculator mein 3% GST alag se add hota hai, isliye ye Ex-GST IBJA rate deta hai.
// Future mein agar Budget/Duty badle toh Vercel Env Variables se bina code edit kiye change kar sakte hain.
const GOLD_INDIA_MARKUP_PERCENT =
  process.env.GOLD_INDIA_MARKUP_PERCENT !== undefined
    ? Number(process.env.GOLD_INDIA_MARKUP_PERCENT)
    : 15.7;

const SILVER_INDIA_MARKUP_PERCENT =
  process.env.SILVER_INDIA_MARKUP_PERCENT !== undefined
    ? Number(process.env.SILVER_INDIA_MARKUP_PERCENT)
    : 18.2;

const GOLD_URL = "https://api.gold-api.com/price/XAU/INR";
const SILVER_URL = "https://api.gold-api.com/price/XAG/INR";

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "NewBaviskarJewellers-LiveRates/2.0"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${url}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function formatIstTime() {
  try {
    const now = new Date();
    const formatted = now.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
    return `Live India Rate • ${formatted} IST`;
  } catch (e) {
    return "Live India Rate • Auto-sync 15m";
  }
}

module.exports = async function handler(req, res) {
  // Vercel Edge Cache: 15 minutes fresh + 5 minutes background revalidate
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=300");
  res.setHeader("Content-Type", "application/json");

  try {
    const [goldData, silverData] = await Promise.all([
      fetchJsonWithTimeout(GOLD_URL),
      fetchJsonWithTimeout(SILVER_URL)
    ]);

    const goldPerOunceINR = Number(goldData && goldData.price);
    const silverPerOunceINR = Number(silverData && silverData.price);

    if (!goldPerOunceINR || Number.isNaN(goldPerOunceINR)) {
      throw new Error("Invalid gold price received from gold-api.com");
    }

    const goldMultiplier =
      1 + (Number.isNaN(GOLD_INDIA_MARKUP_PERCENT) ? 15.7 : GOLD_INDIA_MARKUP_PERCENT) / 100;
    const silverMultiplier =
      1 + (Number.isNaN(SILVER_INDIA_MARKUP_PERCENT) ? 18.2 : SILVER_INDIA_MARKUP_PERCENT) / 100;

    // 1. Gold Rates (Per 10 Grams in INR — Ex-GST, IBJA Benchmark Parity)
    const goldPerGram24K = (goldPerOunceINR / TROY_OUNCE_IN_GRAMS) * goldMultiplier;
    const gold24k = Math.round(goldPerGram24K * 10);
    const gold22k = Math.round(gold24k * (22 / 24)); // BIS 916 (91.67%)
    const gold18k = Math.round(gold24k * (18 / 24)); // BIS 750 (75.00%)

    // 2. Silver Rate (Per 1 Kilogram in INR — Ex-GST, IBJA Benchmark Parity)
    let silver1kg = null;
    if (silverPerOunceINR && !Number.isNaN(silverPerOunceINR)) {
      const silverPerGram = (silverPerOunceINR / TROY_OUNCE_IN_GRAMS) * silverMultiplier;
      silver1kg = Math.round(silverPerGram * 1000);
    }

    return res.status(200).json({
      isLive: true,
      source: "gold-api.com (India IBJA Parity)",
      gold24k,
      gold22k,
      gold18k,
      silver1kg,
      updatedAt: formatIstTime(),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    // Fallback to Supabase Admin Showroom Rates if API is unreachable
    return res.status(200).json({
      isLive: false,
      source: "admin_settings_fallback",
      error: err.message,
      updatedAt: "Showroom Verified Rate"
    });
  }
};
